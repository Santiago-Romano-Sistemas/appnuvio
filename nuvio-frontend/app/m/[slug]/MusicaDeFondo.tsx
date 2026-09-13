"use client";

// Música de fondo del menú público.
//
// Los navegadores no dejan reproducir sonido hasta que la persona interactúa
// con la página (política de autoplay de Chrome y Safari, sin excepción). Por
// eso no se intenta sonar al cargar: se espera la primera interacción que el
// navegador acepta como "gesto del usuario" y recién ahí arranca.
//
// Ojo con el scroll: NO cuenta como gesto para esa política. Se escucha igual
// (en escritorio, la rueda a veces sí habilita), pero en el celular lo que
// destraba el audio es el primer toque. Por eso se reintenta en cada evento
// hasta que un play() sale bien, en vez de rendirse al primer rechazo.

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "@/context/LanguageContext";

// "Volumen moderado": de fondo, que acompañe sin tapar una conversación en la
// mesa. El volumen del sistema del teléfono sigue mandando por encima de esto.
const VOLUMEN = 0.35;

// Eventos que pueden destrabar el audio. touchend y pointerdown son los que
// realmente cuentan en mobile; el resto suma en escritorio.
const EVENTOS_GESTO = ["pointerdown", "touchend", "keydown", "click", "wheel", "scroll"] as const;

export default function MusicaDeFondo({
  url,
  slug,
  conMozo,
  theme,
}: {
  url: string;
  slug: string;
  /** Si está el mozo virtual abajo a la izquierda, el botón se corre arriba. */
  conMozo: boolean;
  theme: "dark" | "light" | "warm";
}) {
  const { t } = useTranslation();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [arranco, setArranco] = useState(false);
  // Si la persona la silenció, se respeta mientras dure la visita: volver a
  // sonar al recargar sería justo lo que la hizo silenciarla.
  const claveSilencio = `nuvio_musica_silenciada_${slug}`;
  const [silenciada, setSilenciada] = useState(false);
  const silenciadaRef = useRef(false);

  useEffect(() => {
    try {
      const guardado = sessionStorage.getItem(claveSilencio) === "1";
      setSilenciada(guardado);
      silenciadaRef.current = guardado;
    } catch {}
  }, [claveSilencio]);

  useEffect(() => {
    const audio = new Audio(url);
    audio.loop = true;
    audio.volume = VOLUMEN;
    // Sólo metadatos al principio: el archivo entero se baja cuando de verdad
    // va a sonar, así no se le consumen datos a quien entra y se va enseguida.
    audio.preload = "metadata";
    audioRef.current = audio;

    let destrabado = false;

    const intentar = () => {
      if (destrabado || silenciadaRef.current) return;
      // play() tiene que llamarse de forma sincrónica dentro del handler del
      // gesto: si se difiere (setTimeout, await antes), Safari lo rechaza.
      audio.play()
        .then(() => {
          destrabado = true;
          setArranco(true);
          quitar();
        })
        .catch(() => {
          // Este evento no contó como gesto (típico: scroll en el celular).
          // Se queda escuchando al siguiente.
        });
    };

    const quitar = () => EVENTOS_GESTO.forEach((ev) => window.removeEventListener(ev, intentar));
    EVENTOS_GESTO.forEach((ev) => window.addEventListener(ev, intentar, { passive: true }));

    // Pestaña en segundo plano o teléfono bloqueado: se pausa. Que el menú siga
    // sonando desde el bolsillo después de cerrar el pedido es un bug.
    const onVisibilidad = () => {
      if (document.hidden) audio.pause();
      else if (destrabado && !silenciadaRef.current) audio.play().catch(() => {});
    };
    document.addEventListener("visibilitychange", onVisibilidad);

    return () => {
      quitar();
      document.removeEventListener("visibilitychange", onVisibilidad);
      audio.pause();
      audio.src = "";
      audioRef.current = null;
    };
  }, [url]);

  function alternar() {
    const audio = audioRef.current;
    if (!audio) return;
    const nueva = !silenciada;
    setSilenciada(nueva);
    silenciadaRef.current = nueva;
    try { sessionStorage.setItem(claveSilencio, nueva ? "1" : "0"); } catch {}
    if (nueva) {
      audio.pause();
    } else {
      // El toque en este botón ya es un gesto válido: arranca aunque todavía
      // no hubiera sonado nunca.
      audio.play().then(() => setArranco(true)).catch(() => {});
    }
  }

  // El botón aparece recién cuando hay algo que controlar: si todavía no sonó
  // y no está silenciada, mostrar un "silenciar" sería confuso.
  if (!arranco && !silenciada) return null;

  const oscuro = theme !== "light";
  return (
    <button
      type="button"
      onClick={alternar}
      aria-label={silenciada ? t("menu.music_unmute") : t("menu.music_mute")}
      title={silenciada ? t("menu.music_unmute") : t("menu.music_mute")}
      className={`fixed left-5 z-30 flex h-11 w-11 items-center justify-center rounded-full border text-lg shadow-lg backdrop-blur transition-all ${
        oscuro ? "border-white/15 bg-slate-900/80 text-white" : "border-slate-200 bg-white/90 text-slate-800"
      }`}
      style={{ bottom: conMozo ? 88 : 20 }}
    >
      {silenciada ? "🔇" : "🎵"}
    </button>
  );
}
