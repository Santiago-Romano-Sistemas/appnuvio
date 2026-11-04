"use client";

import { useEffect, useRef, useState } from "react";

// Galería del detalle de producto: se desliza con el dedo (scroll-snap), con
// flechas en pantallas grandes y puntitos para saber en qué foto se está.
export default function ProductGallery({ srcs, alt }: { srcs: string[]; alt: string }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const onScroll = () => {
      const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
      setIndex(Math.max(0, Math.min(srcs.length - 1, i)));
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [srcs.length]);

  function goTo(i: number) {
    const el = trackRef.current;
    if (!el) return;
    const next = (i + srcs.length) % srcs.length;
    el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
  }

  if (srcs.length === 0) return null;

  return (
    <div className="absolute inset-0">
      <div
        ref={trackRef}
        className="flex h-full w-full overflow-x-auto snap-x snap-mandatory scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {srcs.map((src, i) => (
          <div key={src + i} className="relative h-full w-full shrink-0 snap-center">
            <img
              src={src}
              alt={srcs.length > 1 ? `${alt} (${i + 1}/${srcs.length})` : alt}
              loading={i === 0 ? "eager" : "lazy"}
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover"
            />
          </div>
        ))}
      </div>

      {srcs.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Foto anterior"
            onClick={(e) => { e.stopPropagation(); goTo(index - 1); }}
            className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 h-8 w-8 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm transition hover:bg-black/65 active:scale-90"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <button
            type="button"
            aria-label="Foto siguiente"
            onClick={(e) => { e.stopPropagation(); goTo(index + 1); }}
            className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm transition hover:bg-black/65 active:scale-90"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </button>
          <div className="absolute bottom-3 inset-x-0 flex justify-center gap-1.5 pointer-events-none">
            {srcs.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full bg-white shadow transition-all duration-300 ${i === index ? "w-5 opacity-100" : "w-1.5 opacity-60"}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
