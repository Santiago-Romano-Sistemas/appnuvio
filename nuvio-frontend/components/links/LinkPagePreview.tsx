"use client";

import type { LinkBlock, LinkPageTheme, PublicLinkPage } from "@/lib/linksApi";

// Paletas predefinidas. Cada una define bg + accent + texto.
export const PALETTES: Record<string, { bg: string; card: string; accent: string; text: string; sub: string }> = {
  night:   { bg: "bg-slate-950",   card: "bg-slate-900/80 border-slate-800",   accent: "#8b5cf6", text: "text-slate-50",  sub: "text-slate-400" },
  ocean:   { bg: "bg-cyan-950",    card: "bg-slate-900/60 border-cyan-900",    accent: "#06b6d4", text: "text-slate-50",  sub: "text-cyan-200/70" },
  rose:    { bg: "bg-rose-950",    card: "bg-rose-900/30 border-rose-900",     accent: "#f43f5e", text: "text-rose-50",   sub: "text-rose-200/70" },
  sunset:  { bg: "bg-orange-950",  card: "bg-orange-900/30 border-orange-900", accent: "#f97316", text: "text-orange-50", sub: "text-orange-200/70" },
  mint:    { bg: "bg-emerald-950", card: "bg-emerald-900/30 border-emerald-900", accent: "#10b981", text: "text-emerald-50", sub: "text-emerald-200/70" },
  paper:   { bg: "bg-stone-100",   card: "bg-white border-stone-200",           accent: "#1f2937", text: "text-stone-900", sub: "text-stone-600" },
};

const BUTTON_SHAPES = {
  pill:    "rounded-full",
  rounded: "rounded-2xl",
  square:  "rounded-md",
};

type PreviewData = {
  title: string;
  bio: string | null;
  avatarUrl: string | null;
  theme: LinkPageTheme | null;
  blocks: Array<Pick<LinkBlock, "id" | "type" | "title" | "url" | "icon" | "config">>;
};

function ensureAbsoluteUrl(raw: string | null | undefined): string {
  if (!raw) return "#";
  const s = String(raw).trim();
  if (!s) return "#";
  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return s;
  if (s.startsWith("//")) return `https:${s}`;
  if (s.startsWith("#") || s.startsWith("/")) return s;
  return `https://${s}`;
}

function youTubeEmbedUrl(raw: string | null) {
  if (!raw) return null;
  const m = raw.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([A-Za-z0-9_-]{6,})/);
  if (!m) return null;
  return `https://www.youtube.com/embed/${m[1]}`;
}

function spotifyEmbedUrl(raw: string | null) {
  if (!raw) return null;
  const m = raw.match(/open\.spotify\.com\/(track|album|playlist|episode|show)\/([A-Za-z0-9]+)/);
  if (!m) return null;
  return `https://open.spotify.com/embed/${m[1]}/${m[2]}`;
}

export function LinkPagePreview({
  data,
  onBlockClick,
  className = "",
}: {
  data: PreviewData;
  onBlockClick?: (block: PreviewData["blocks"][number]) => void;
  className?: string;
}) {
  const paletteKey = data.theme?.palette || "night";
  const palette = PALETTES[paletteKey] || PALETTES.night;
  const accent = data.theme?.accent || palette.accent;
  const shape = BUTTON_SHAPES[data.theme?.buttonShape || "rounded"] || BUTTON_SHAPES.rounded;
  const bannerUrl = data.theme?.bannerUrl;

  return (
    <div className={`min-h-full w-full ${palette.bg} ${palette.text} flex flex-col ${className}`}>
      {/* Keyframes para glow animado de links destacados */}
      <style>{`
        @keyframes featuredGlow {
          0%,100% { box-shadow: 0 0 0 2px ${accent}bb, 0 0 10px ${accent}33; }
          50% { box-shadow: 0 0 0 2px ${accent}, 0 0 28px ${accent}66; }
        }
        .featured-block { animation: featuredGlow 2.5s ease-in-out infinite; }
      `}</style>

      {/* Banner / portada */}
      {bannerUrl && (
        <div className="w-full h-36 shrink-0 relative overflow-hidden">
          <img src={bannerUrl} alt="" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-black/20" />
        </div>
      )}

      <div className={`flex flex-col items-center px-4 pb-10 flex-1 ${bannerUrl ? "pt-0" : "pt-10"}`}>
        <div className="w-full max-w-md flex flex-col items-center">
          {/* Avatar */}
          <div className={`relative mb-4 ${bannerUrl ? "-mt-12 z-10" : ""}`}>
            {data.avatarUrl ? (
              <img
                src={data.avatarUrl}
                alt={data.title}
                className="w-24 h-24 rounded-full object-cover border-4"
                style={{ borderColor: accent }}
              />
            ) : (
              <div
                className="w-24 h-24 rounded-full flex items-center justify-center text-3xl font-bold"
                style={{ backgroundColor: accent, color: "#fff" }}
              >
                {(data.title || "?").charAt(0).toUpperCase()}
              </div>
            )}
          </div>

          {/* Título y bio */}
          <h1 className="text-xl font-bold text-center">{data.title || "Tu nombre"}</h1>
          {data.bio && (
            <p className={`mt-2 text-sm text-center leading-relaxed ${palette.sub}`}>{data.bio}</p>
          )}

          {/* Bloques */}
          <div className="mt-8 w-full space-y-3">
            {data.blocks.length === 0 ? (
              <div className={`text-center text-sm ${palette.sub} py-8`}>
                Todavía no hay bloques. Agregá tu primer link.
              </div>
            ) : (
              data.blocks.map((b) => {
                const isFeatured = !!(b.config?.featured);

                if (b.type === "YOUTUBE") {
                  const embed = youTubeEmbedUrl(b.url);
                  return (
                    <div key={b.id} className={`overflow-hidden border ${palette.card} ${shape} ${isFeatured ? "featured-block" : ""}`}>
                      {b.title && (
                        <div className="px-4 py-3 text-sm font-semibold flex items-center gap-2">
                          {isFeatured && <span className="text-amber-400">★</span>}
                          {b.title}
                        </div>
                      )}
                      {embed ? (
                        <div className="aspect-video w-full">
                          <iframe
                            src={embed}
                            className="w-full h-full"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                            allowFullScreen
                          />
                        </div>
                      ) : (
                        <div className={`px-4 py-6 text-xs ${palette.sub}`}>URL de YouTube inválida</div>
                      )}
                    </div>
                  );
                }

                if (b.type === "SPOTIFY") {
                  const embed = spotifyEmbedUrl(b.url);
                  return (
                    <div key={b.id} className={`overflow-hidden border ${palette.card} ${shape} ${isFeatured ? "featured-block" : ""}`}>
                      {b.title && (
                        <div className="px-4 py-3 text-sm font-semibold flex items-center gap-2">
                          {isFeatured && <span className="text-amber-400">★</span>}
                          {b.title}
                        </div>
                      )}
                      {embed ? (
                        <iframe
                          src={embed}
                          className="w-full"
                          height={152}
                          frameBorder="0"
                          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                        />
                      ) : (
                        <div className={`px-4 py-6 text-xs ${palette.sub}`}>URL de Spotify inválida</div>
                      )}
                    </div>
                  );
                }

                if (b.type === "INSTAGRAM") {
                  return (
                    <a
                      key={b.id}
                      href={ensureAbsoluteUrl(b.url)}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => onBlockClick?.(b)}
                      className={`block px-5 py-4 border transition-all hover:scale-[1.02] ${palette.card} ${shape} ${isFeatured ? "featured-block" : ""}`}
                    >
                      <div className="flex items-center gap-3">
                        {isFeatured && <span className="text-amber-400 text-sm">★</span>}
                        <span className="text-2xl">📸</span>
                        <span className="text-sm font-semibold flex-1">{b.title}</span>
                      </div>
                    </a>
                  );
                }

                // LINK default
                return (
                  <a
                    key={b.id}
                    href={ensureAbsoluteUrl(b.url)}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => onBlockClick?.(b)}
                    className={`block px-5 py-4 border text-center font-semibold transition-all hover:scale-[1.02] ${palette.card} ${shape} ${isFeatured ? "featured-block" : ""}`}
                  >
                    <span className="inline-flex items-center gap-2">
                      {isFeatured && <span className="text-amber-400">★</span>}
                      {b.icon && <span className="text-lg leading-none">{b.icon}</span>}
                      <span>{b.title}</span>
                    </span>
                  </a>
                );
              })
            )}
          </div>

          <div className={`mt-10 text-xs ${palette.sub} opacity-70`}>
            hecho con <span className="font-bold">Nuvio Links</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// Helper: convierte respuesta pública en formato PreviewData
export function publicToPreview(page: PublicLinkPage): PreviewData {
  return {
    title: page.title,
    bio: page.bio,
    avatarUrl: page.avatarUrl,
    theme: page.theme,
    blocks: page.blocks.map((b) => ({
      id: b.id, type: b.type, title: b.title, url: b.url, icon: b.icon, config: b.config,
    })),
  };
}
