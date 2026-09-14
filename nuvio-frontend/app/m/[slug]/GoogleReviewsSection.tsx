"use client";

// Reseñas del negocio en Google, al final del menú público.
//
// Reemplaza al sistema de reseñas propio: en vez de juntar reseñas en Nuvio
// (que nadie más ve), el comensal deja la reseña en Google Maps, donde suma de
// verdad para el negocio. Acá se muestra el puntaje y la cantidad de reseñas
// del lugar, más el botón para dejar la propia.
//
// El puntaje llega por un endpoint aparte del menú, así que si Google tarda o
// falla el menú carga igual y esta sección aparece cuando hay datos.

import { useEffect, useId, useState } from "react";
import type { CSSProperties } from "react";
import { useTranslation } from "@/context/LanguageContext";
import { getGoogleRating, type GoogleRating } from "@/lib/api";
import { textoSobre } from "@/lib/contraste";

const STAR_PATH =
  "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z";

/**
 * Estrella parcialmente rellena. Google redondea el promedio a un decimal
 * (ej. 4,3), así que el relleno es proporcional y no sólo entero o medio.
 */
function Star({ fill, uid, color, empty }: { fill: number; uid: string; color: string; empty: string }) {
  const ancho = Math.max(0, Math.min(1, fill)) * 24;
  return (
    <svg viewBox="0 0 24 24" style={{ width: "1em", height: "1em", display: "block", flexShrink: 0 }} aria-hidden>
      <defs>
        <clipPath id={uid}>
          <rect x="0" y="0" width={ancho} height="24" />
        </clipPath>
      </defs>
      <path fill={empty} d={STAR_PATH} />
      <path fill={color} d={STAR_PATH} clipPath={`url(#${uid})`} />
    </svg>
  );
}

function Estrellas({ rating, size, color, empty }: { rating: number; size: number; color: string; empty: string }) {
  // Los clipPath necesitan ids únicos en toda la página: con ids fijos, si hay
  // dos filas de estrellas el navegador usa la primera definición y el relleno
  // parcial de la segunda sale con el valor de la primera.
  const base = useId().replace(/:/g, "");
  return (
    <span style={{ display: "inline-flex", gap: 3, fontSize: size }} role="img" aria-label={`${rating} de 5`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <Star key={i} fill={rating - i} uid={`${base}-gstar-${i}`} color={color} empty={empty} />
      ))}
    </span>
  );
}

/** "G" de Google con sus colores, para que la sección se reconozca de un vistazo. */
function GoogleG({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden style={{ flexShrink: 0 }}>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export default function GoogleReviewsSection({
  slug,
  theme,
  primaryColor,
  cardColor,
}: {
  slug: string;
  theme: "dark" | "light" | "warm";
  primaryColor?: string | null;
  cardColor?: string | null;
}) {
  const { t, locale } = useTranslation();
  const [data, setData] = useState<GoogleRating | null>(null);

  useEffect(() => {
    let vivo = true;
    getGoogleRating(slug)
      .then((r) => { if (vivo) setData(r); })
      .catch(() => { if (vivo) setData({ disponible: false }); });
    return () => { vivo = false; };
  }, [slug]);

  // Sin lugar vinculado (o mientras carga) no se muestra nada: una sección de
  // reseñas vacía o con un spinner al pie del menú sólo resta.
  if (!data || !data.disponible) return null;

  const isDark = theme === "dark" || (theme === "warm" && !cardColor);
  const accent = primaryColor || (isDark ? "#3B82F6" : "#2563EB");
  // El color lo elige el dueño: sobre un amarillo o un lima, el texto blanco del
  // boton no se lee.
  const accentTexto = textoSobre(accent);

  const D = isDark
    ? {
        sectionBg: "linear-gradient(180deg, #020617 0%, #0B1220 50%, #020617 100%)",
        border: "#162032",
        textPrimary: "#E0E7FF",
        textSecondary: "#A5B4FC",
        star: "#FBBF24",
        emptyStar: "#1E3A5F",
        secondaryBtnBg: "rgba(255,255,255,0.04)",
      }
    : {
        // Fondo casi blanco con un borde algo mas marcado: sobre la pagina clara,
        // el degrade lavanda y el borde suave hacian que la seccion no se
        // despegara del fondo.
        sectionBg: "linear-gradient(180deg, #FFFFFF 0%, #F6F7FE 100%)",
        border: "#D5DBEC",
        textPrimary: "#0B1220",
        // Antes #475569: el conteo de reseñas y el rotulo quedaban grisados.
        textSecondary: "#3F4A5F",
        star: "#F59E0B",
        emptyStar: "#D7DDEA",
        secondaryBtnBg: "#FFFFFF",
      };

  const tieneReseñas = data.rating !== null && data.total > 0;
  // Formato local: 4,7 en español, 4.7 en inglés.
  const promedio = tieneReseñas
    ? data.rating!.toLocaleString(locale === "en" ? "en-US" : "es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })
    : null;

  const botonBase: CSSProperties = {
    display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
    width: "100%", padding: "12px 16px", borderRadius: 12,
    fontSize: 14, fontWeight: 700, textDecoration: "none", boxSizing: "border-box",
  };

  return (
    <section
      style={{
        marginTop: 32, borderRadius: 20, overflow: "hidden",
        background: D.sectionBg, color: D.textPrimary,
        border: `1px solid ${D.border}`, padding: "22px 20px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
        <GoogleG size={16} />
        <p style={{ fontSize: 10, letterSpacing: "0.14em", textTransform: "uppercase", color: D.textSecondary, fontWeight: 700, margin: 0 }}>
          {t("reviews.google_title")}
        </p>
      </div>

      {tieneReseñas ? (
        <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 20 }}>
          <span style={{ fontSize: 52, fontWeight: 900, lineHeight: 1, color: D.textPrimary, letterSpacing: "-0.02em" }}>
            {promedio}
          </span>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <Estrellas rating={data.rating!} size={20} color={D.star} empty={D.emptyStar} />
            <span style={{ fontSize: 13, color: D.textSecondary, fontWeight: 600 }}>
              {t(data.total === 1 ? "reviews.google_count_one" : "reviews.google_count", {
                total: data.total.toLocaleString(locale === "en" ? "en-US" : "es-AR"),
              })}
            </span>
          </div>
        </div>
      ) : (
        // Lugar nuevo, sin reseñas todavía: se invita a ser el primero en vez
        // de mostrar un "0,0" que haría parecer pésimo al negocio.
        <p style={{ fontSize: 15, color: D.textSecondary, margin: "0 0 20px", lineHeight: 1.5 }}>
          {t("reviews.google_empty")}
        </p>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <a
          href={data.urlResena}
          target="_blank"
          rel="noopener noreferrer"
          style={{ ...botonBase, background: accent, color: accentTexto }}
        >
          ⭐ {t("reviews.google_leave")}
        </a>
        {tieneReseñas && (
          <a
            href={data.urlVerResenas}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              ...botonBase, background: D.secondaryBtnBg, color: D.textPrimary,
              border: `1px solid ${D.border}`, fontWeight: 700,
              boxShadow: isDark ? "none" : "0 1px 2px rgba(11,18,32,0.05)",
            }}
          >
            <GoogleG size={16} /> {t("reviews.google_see_all")}
          </a>
        )}
      </div>
    </section>
  );
}
