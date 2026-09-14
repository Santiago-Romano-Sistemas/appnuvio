"use client";

// Cinta de anuncios del menú: un texto que corre en loop, tipo cartel de
// novedades, donde el negocio avisa lo que quiera ("los martes 10% en
// efectivo", "delivery gratis desde $15.000", etc).
//
// La animación es CSS pura (transform) y no JavaScript: corre en el compositor
// del navegador, así que no pelea con el scroll del menú ni consume batería en
// un celular viejo.

import { useEffect, useId, useMemo, useState } from "react";

export type TamanoCinta = "sm" | "md" | "lg";

const TAMANOS: Record<TamanoCinta, { fuente: number; alto: number; separacion: number }> = {
  sm: { fuente: 13, alto: 34, separacion: 28 },
  md: { fuente: 16, alto: 44, separacion: 36 },
  lg: { fuente: 21, alto: 58, separacion: 48 },
};

// Velocidad de lectura cómoda: ~28 píxeles por segundo. La duración sale del
// largo real del texto, para que un aviso corto no pase volando y uno largo no
// tarde una eternidad.
const PIXELES_POR_SEGUNDO = 28;
const ANCHO_APROX_POR_CARACTER = 0.58; // em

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

export default function CintaAnuncios({
  items,
  size = "md",
  color,
  textoColor,
}: {
  items: string[];
  size?: TamanoCinta;
  color: string;
  /** Por defecto se calcula según el color de fondo. */
  textoColor?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const [sinMovimiento, setSinMovimiento] = useState(false);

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

  const limpios = useMemo(() => items.map((i) => i.trim()).filter(Boolean), [items]);

  const { fuente, alto, separacion } = TAMANOS[size];
  const colorTexto = textoColor ?? textoSobre(color);

  const duracion = useMemo(() => {
    const caracteres = limpios.join("").length + limpios.length * 3;
    const anchoAprox = caracteres * ANCHO_APROX_POR_CARACTER * fuente;
    return Math.min(120, Math.max(12, Math.round(anchoAprox / PIXELES_POR_SEGUNDO)));
  }, [limpios, fuente]);

  if (limpios.length === 0) return null;

  if (sinMovimiento) {
    return (
      <div
        role="status"
        style={{
          background: color, color: colorTexto, borderRadius: 12,
          padding: "10px 16px", display: "flex", flexWrap: "wrap",
          justifyContent: "center", gap: `${separacion / 2}px`,
          fontSize: fuente, fontWeight: 600, lineHeight: 1.4, textAlign: "center",
        }}
      >
        {limpios.map((texto, i) => (
          <span key={i}>{texto}</span>
        ))}
      </div>
    );
  }

  // La tira se repite dos veces y se desplaza exactamente la mitad: cuando
  // termina la primera copia, la segunda está justo donde arrancó la primera,
  // así el loop no tiene salto ni corte visible.
  const tira = (
    <div
      aria-hidden
      style={{ display: "flex", alignItems: "center", gap: `${separacion}px`, paddingRight: `${separacion}px`, flexShrink: 0 }}
    >
      {limpios.map((texto, i) => (
        <span key={i} style={{ display: "inline-flex", alignItems: "center", gap: `${separacion}px`, whiteSpace: "nowrap" }}>
          {texto}
          <span style={{ opacity: 0.55 }}>•</span>
        </span>
      ))}
    </div>
  );

  return (
    <div
      style={{
        background: color, color: colorTexto, borderRadius: 12,
        height: alto, overflow: "hidden", position: "relative",
        display: "flex", alignItems: "center",
      }}
    >
      <style>{`
        @keyframes cinta-${uid} { from { transform: translateX(0); } to { transform: translateX(-50%); } }
        .cinta-${uid} {
          display: flex;
          width: max-content;
          animation: cinta-${uid} ${duracion}s linear infinite;
        }
        /* En escritorio, pasar el mouse la frena para poder leer tranquilo. */
        .cinta-${uid}:hover { animation-play-state: paused; }
      `}</style>

      <div className={`cinta-${uid}`} style={{ fontSize: fuente, fontWeight: 600, letterSpacing: "-0.01em" }}>
        {tira}
        {tira}
      </div>

      {/* Lo mismo en texto plano para lectores de pantalla: la tira duplicada
          y con aria-hidden les leería todo dos veces. */}
      <span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" }}>
        {limpios.join(". ")}
      </span>
    </div>
  );
}
