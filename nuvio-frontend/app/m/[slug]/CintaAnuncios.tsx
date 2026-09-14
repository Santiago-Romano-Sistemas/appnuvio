"use client";

// Cinta de anuncios del menú: avisos que corren en loop, tipo cartel de
// novedades ("los martes 10% en efectivo", "delivery gratis desde $15.000").
//
// Cada aviso puede ser texto, una imagen, o imagen + texto. La clave para que
// una cinta mezclada no se vea desprolija es que TODOS los avisos compartan la
// misma altura: la imagen se ajusta al alto de la cinta (nunca al revés), así
// un aviso con logo y otro de solo texto quedan alineados y del mismo porte.
//
// La animación es CSS pura (transform) y no JavaScript: corre en el compositor
// del navegador, así que no pelea con el scroll del menú ni consume batería en
// un celular viejo.

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useTranslation } from "@/context/LanguageContext";
import { resolveMediaUrl } from "@/lib/media";

export type TamanoCinta = "sm" | "md" | "lg";

export type AnuncioCinta = { texto?: string; imagen?: string };

/** Cuándo se abre solo el detalle. "off" = sólo si el comensal lo toca. */
export type MomentoPopup = "off" | "entrada" | "mitad" | "final";

// Fracción del recorrido del menú que dispara el pop-up.
const AVANCE = { mitad: 0.5, final: 0.92 } as const;
// Un respiro antes de saltar al entrar: que el menú termine de pintar y la
// persona vea dónde está parada antes de taparle la pantalla.
const DEMORA_ENTRADA_MS = 1400;

/** Acepta el formato viejo (solo strings) además del nuevo. */
export type AnuncioEntrada = string | AnuncioCinta;

// Medidas por tamaño: la primera es para celular y la segunda de tablet para
// arriba. En un celular, la cinta "grande" del escritorio se come media
// pantalla, así que cada tamaño baja un escalón.
const TAMANOS: Record<TamanoCinta, { movil: [number, number, number]; ancho: [number, number, number] }> = {
  //                    [alto, fuente, separación]
  sm: { movil: [36, 14, 24], ancho: [41, 16, 34] },
  md: { movil: [46, 17, 31], ancho: [53, 19, 43] },
  lg: { movil: [58, 20, 38], ancho: [70, 25, 58] },
};

// Velocidad de lectura cómoda: ~28 píxeles por segundo. La duración sale del
// largo real del contenido, para que un aviso corto no pase volando y uno largo
// no tarde una eternidad.
const PIXELES_POR_SEGUNDO = 28;
const ANCHO_APROX_POR_CARACTER = 0.58; // em
// Una imagen ocupa, en promedio, poco más que un cuadrado del alto de la cinta.
const ANCHO_APROX_IMAGEN = 2.2; // × alto de la imagen

/**
 * Texto oscuro o claro según el color de fondo. El dueño elige el color del
 * menú y puede ser un amarillo o un lima: con texto blanco fijo, la cinta
 * quedaría ilegible. Fórmula de luminancia percibida (el ojo ve el verde mucho
 * más brillante que el azul).
 */
function textoSobre(colorHex: string): string {
  const hex = colorHex.replace("#", "");
  const full = hex.length === 3 ? hex.split("").map((c) => c + c).join("") : hex;
  if (full.length !== 6 || /[^0-9a-f]/i.test(full)) return "#ffffff";
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62 ? "#0b1220" : "#ffffff";
}

function normalizar(items: AnuncioEntrada[]): AnuncioCinta[] {
  return items
    .map((it) => (typeof it === "string" ? { texto: it } : it ?? {}))
    .map((it) => ({ texto: (it.texto ?? "").trim(), imagen: (it.imagen ?? "").trim() }))
    .filter((it) => it.texto || it.imagen);
}

export default function CintaAnuncios({
  items,
  size = "md",
  color,
  textoColor,
  interactivo = true,
  theme = "dark",
  popup = "off",
}: {
  items: AnuncioEntrada[];
  size?: TamanoCinta;
  color: string;
  /** Por defecto se calcula según el color de fondo. */
  textoColor?: string;
  /** Tocar la cinta abre los avisos en grande. Se puede apagar para vistas previas estáticas. */
  interactivo?: boolean;
  /** Tema del menú, para que el detalle no quede blanco sobre un menú oscuro. */
  theme?: "dark" | "light" | "warm";
  /** Momento en que el detalle se abre solo. */
  popup?: MomentoPopup;
}) {
  const { t } = useTranslation();
  const uid = useId().replace(/:/g, "");
  const [sinMovimiento, setSinMovimiento] = useState(false);
  // Detalle: la cinta pasa rápido y una imagen ahí adentro se ve chiquita. Al
  // tocarla se abren todos los avisos en grande, que es donde la imagen sirve.
  const [abierto, setAbierto] = useState(false);

  const cerrar = useCallback(() => setAbierto(false), []);

  useEffect(() => {
    if (!abierto) return;
    const onTecla = (e: KeyboardEvent) => { if (e.key === "Escape") cerrar(); };
    window.addEventListener("keydown", onTecla);
    // Sin esto, el menú de atrás scrollea mientras el detalle está abierto.
    const overflowPrevio = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onTecla);
      document.body.style.overflow = overflowPrevio;
    };
  }, [abierto, cerrar]);

  // ── Pop-up automático ──────────────────────────────────────────────────
  // Una sola vez POR CARGA de la página: que reaparezca cada vez que se cruza
  // la mitad del menú sería motivo suficiente para cerrar la pestaña, pero al
  // recargar tiene que volver a salir. Por eso la marca vive en memoria y no en
  // sessionStorage, que sobrevive a los refrescos de la misma pestaña.
  const yaMostrado = useRef(false);

  const marcarVisto = useCallback(() => {
    yaMostrado.current = true;
  }, []);

  useEffect(() => {
    if (popup === "off" || yaMostrado.current) return;

    const abrirSolo = () => {
      if (yaMostrado.current) return;
      marcarVisto();
      setAbierto(true);
    };

    if (popup === "entrada") {
      const t = setTimeout(abrirSolo, DEMORA_ENTRADA_MS);
      return () => clearTimeout(t);
    }

    const objetivo = AVANCE[popup];
    const alScrollear = () => {
      const alto = document.documentElement.scrollHeight - window.innerHeight;
      // Menú corto que no llega a scrollear: si no, el aviso no aparecería nunca.
      const avance = alto <= 0 ? 1 : (window.scrollY || 0) / alto;
      if (avance >= objetivo) {
        window.removeEventListener("scroll", alScrollear);
        abrirSolo();
      }
    };
    window.addEventListener("scroll", alScrollear, { passive: true });
    // Una pasada inicial por si el menú entra entero en la pantalla.
    const t = setTimeout(alScrollear, 1200);
    return () => {
      window.removeEventListener("scroll", alScrollear);
      clearTimeout(t);
    };
  }, [popup, marcarVisto]);

  // Hay gente que marca "reducir movimiento" en el sistema porque el texto en
  // movimiento la marea. Para esa gente la cinta se queda quieta y muestra los
  // avisos en varias líneas: el contenido no se pierde.
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const aplicar = () => setSinMovimiento(mq.matches);
    aplicar();
    mq.addEventListener("change", aplicar);
    return () => mq.removeEventListener("change", aplicar);
  }, []);

  const avisos = useMemo(() => normalizar(items), [items]);

  const [altoM, fuenteM, sepM] = TAMANOS[size].movil;
  const [altoD, fuenteD, sepD] = TAMANOS[size].ancho;
  const colorTexto = textoColor ?? textoSobre(color);

  const duracion = useMemo(() => {
    const caracteres = avisos.reduce((acc, a) => acc + (a.texto?.length ?? 0) + 3, 0);
    const imagenes = avisos.filter((a) => a.imagen).length;
    const anchoAprox = caracteres * ANCHO_APROX_POR_CARACTER * fuenteD + imagenes * altoD * ANCHO_APROX_IMAGEN;
    return Math.min(140, Math.max(12, Math.round(anchoAprox / PIXELES_POR_SEGUNDO)));
  }, [avisos, fuenteD, altoD]);

  if (avisos.length === 0) return null;

  // Un aviso: imagen y/o texto, siempre centrado verticalmente y con la imagen
  // atada al alto de la cinta.
  const chip = (a: AnuncioCinta, key: string | number, quieto = false) => {
    const src = a.imagen ? resolveMediaUrl(a.imagen) : null;
    return (
      <span
        key={key}
        style={{
          display: "inline-flex", alignItems: "center", gap: "0.55em",
          whiteSpace: quieto ? "normal" : "nowrap",
        }}
      >
        {src && (
          // El alto manda y el ancho sigue a la proporción de la imagen, con un
          // tope para que una foto muy panorámica no se robe toda la cinta.
          <img
            src={src}
            alt={a.texto || ""}
            loading="lazy"
            decoding="async"
            style={{
              height: "var(--cinta-img)",
              width: "auto",
              maxWidth: "calc(var(--cinta-img) * 4)",
              objectFit: "cover",
              borderRadius: 6,
              display: "block",
              flexShrink: 0,
            }}
          />
        )}
        {a.texto && <span>{a.texto}</span>}
      </span>
    );
  };

  const oscuro = theme !== "light";

  // Atributos para que la cinta se comporte como botón: sirve con el dedo, con
  // el mouse y con teclado, sin envolver todo en un <button> (que dentro de una
  // animación con imágenes se porta distinto entre navegadores).
  const propsTocable = interactivo
    ? {
        role: "button" as const,
        tabIndex: 0,
        onClick: () => { marcarVisto(); setAbierto(true); },
        onKeyDown: (e: React.KeyboardEvent) => {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); marcarVisto(); setAbierto(true); }
        },
        style: { cursor: "pointer" as const },
      }
    : {};

  const detalle = abierto ? (
    <div
      onClick={cerrar}
      role="dialog"
      aria-modal="true"
      aria-label={t("menu.ann_title_plural")}
      style={{
        position: "fixed", inset: 0, zIndex: 60,
        background: "rgba(2,6,23,0.82)", backdropFilter: "blur(3px)",
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: 16, overflowY: "auto",
      }}
    >
      {/* El click adentro no cierra: si no, arrastrar para hacer zoom en una
          imagen cerraría el detalle de casualidad. */}
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: oscuro ? "#0f1c2e" : "#ffffff",
          color: oscuro ? "#e2e8f0" : "#0b1220",
          border: `1px solid ${oscuro ? "#1e3a5f" : "#e2e8f0"}`,
          borderRadius: 18, width: "100%", maxWidth: 560,
          maxHeight: "88vh", overflowY: "auto",
          boxShadow: "0 24px 60px rgba(0,0,0,0.45)",
        }}
      >
        <div
          style={{
            position: "sticky", top: 0, zIndex: 1,
            display: "flex", alignItems: "center", justifyContent: "space-between",
            gap: 12, padding: "14px 16px",
            background: color, color: colorTexto,
          }}
        >
          <span style={{ fontSize: 13, fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase" }}>
            {t(avisos.length === 1 ? "menu.ann_title_one" : "menu.ann_title_plural")}
          </span>
          <button
            type="button"
            onClick={cerrar}
            aria-label={t("common.close")}
            style={{
              border: "none", background: "rgba(0,0,0,0.15)", color: colorTexto,
              width: 30, height: 30, borderRadius: 999, fontSize: 16, lineHeight: 1,
              cursor: "pointer", flexShrink: 0,
            }}
          >
            ✕
          </button>
        </div>

        <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 18 }}>
          {avisos.map((a, i) => {
            const src = a.imagen ? resolveMediaUrl(a.imagen) : null;
            return (
              <div key={i} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {src && (
                  // Acá manda la imagen: entera, sin recortar (contain), que es
                  // el motivo de abrir el detalle.
                  <img
                    src={src}
                    alt={a.texto || ""}
                    style={{
                      width: "100%", maxHeight: "60vh", objectFit: "contain",
                      borderRadius: 12, display: "block",
                      background: oscuro ? "#0a1628" : "#f8fafc",
                    }}
                  />
                )}
                {a.texto && (
                  <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5, fontWeight: 600, textAlign: src ? "center" : "left" }}>
                    {a.texto}
                  </p>
                )}
                {i < avisos.length - 1 && (
                  <hr style={{ border: 0, borderTop: `1px solid ${oscuro ? "#1e3a5f" : "#e2e8f0"}`, margin: "4px 0 0" }} />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  ) : null;

  // Las medidas viven en variables CSS para poder cambiarlas por media query:
  // en JS no se puede saber el ancho de pantalla sin romper el render del
  // servidor ni provocar un salto al hidratar.
  //
  // Van en la hoja de estilos y NO en el style del elemento: un estilo inline le
  // gana a cualquier media query, así que puestas ahí la cinta se quedaba
  // siempre con las medidas de celular, también en tablet y escritorio.
  const estilos = `
    .cinta-${uid} {
      --cinta-alto: ${altoM}px;
      --cinta-fuente: ${fuenteM}px;
      --cinta-sep: ${sepM}px;
      --cinta-img: calc(var(--cinta-alto) - 10px);
    }
    @media (min-width: 640px) {
      .cinta-${uid} {
        --cinta-alto: ${altoD}px;
        --cinta-fuente: ${fuenteD}px;
        --cinta-sep: ${sepD}px;
      }
    }
    @keyframes cintaMov-${uid} { from { transform: translateX(0); } to { transform: translateX(-50%); } }
    .cintaTira-${uid} {
      display: flex;
      width: max-content;
      animation: cintaMov-${uid} ${duracion}s linear infinite;
    }
    /* En escritorio, pasar el mouse la frena para poder leer tranquilo. */
    .cinta-${uid}:hover .cintaTira-${uid} { animation-play-state: paused; }
  `;

  if (sinMovimiento) {
    return (
      <div className={`cinta-${uid}`}>
        <style>{estilos}</style>
        <div
          role="status"
          {...propsTocable}
          style={{
            ...(propsTocable.style ?? {}),
            background: color, color: colorTexto, borderRadius: 12,
            padding: "10px 16px", display: "flex", flexWrap: "wrap",
            justifyContent: "center", alignItems: "center", gap: "calc(var(--cinta-sep) / 2)",
            fontSize: "var(--cinta-fuente)", fontWeight: 600, lineHeight: 1.4, textAlign: "center",
          }}
        >
          {avisos.map((a, i) => chip(a, i, true))}
        </div>
        {detalle}
      </div>
    );
  }

  // La tira se repite dos veces y se desplaza exactamente la mitad: cuando
  // termina la primera copia, la segunda está justo donde arrancó la primera,
  // así el loop no tiene salto ni corte visible.
  const tira = (copia: string) => (
    <div
      aria-hidden
      style={{
        display: "flex", alignItems: "center",
        gap: "var(--cinta-sep)", paddingRight: "var(--cinta-sep)", flexShrink: 0,
      }}
    >
      {avisos.map((a, i) => (
        <span key={`${copia}-${i}`} style={{ display: "inline-flex", alignItems: "center", gap: "var(--cinta-sep)" }}>
          {chip(a, `${copia}-c-${i}`)}
          <span style={{ opacity: 0.55 }}>•</span>
        </span>
      ))}
    </div>
  );

  return (
    <div className={`cinta-${uid}`}>
      <style>{estilos}</style>
      <div
        {...propsTocable}
        aria-label={interactivo ? t("menu.ann_open") : undefined}
        style={{
          background: color, color: colorTexto, borderRadius: 12,
          height: "var(--cinta-alto)", overflow: "hidden", position: "relative",
          display: "flex", alignItems: "center",
          ...(propsTocable.style ?? {}),
        }}
      >
        <div className={`cintaTira-${uid}`} style={{ fontSize: "var(--cinta-fuente)", fontWeight: 600, letterSpacing: "-0.01em" }}>
          {tira("a")}
          {tira("b")}
        </div>

        {/* Lo mismo en texto para lectores de pantalla: la tira duplicada va con
            aria-hidden, si no leerían todo dos veces. */}
        <span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" }}>
          {avisos.map((a) => a.texto).filter(Boolean).join(". ")}
        </span>
      </div>
      {detalle}
    </div>
  );
}
