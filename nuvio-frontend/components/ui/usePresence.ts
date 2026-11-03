"use client";

import { useEffect, useState } from "react";

/**
 * Mantiene montado un modal unos milisegundos después de cerrarlo, para que
 * se vea la animación de salida. `closing` es true durante esa salida.
 */
export function usePresence(open: boolean, exitMs = 200) {
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);

  if (open && !mounted) setMounted(true);
  if (open && closing) setClosing(false);
  if (!open && mounted && !closing) setClosing(true);

  useEffect(() => {
    if (!closing) return;
    const id = setTimeout(() => {
      setMounted(false);
      setClosing(false);
    }, exitMs);
    return () => clearTimeout(id);
  }, [closing, exitMs]);

  return { mounted, closing };
}
