"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function LinksBienvenidoPage() {
  const router = useRouter();
  const [countdown, setCountdown] = useState(5);

  useEffect(() => {
    const interval = setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) {
          clearInterval(interval);
          router.push("/links/dashboard");
          return 0;
        }
        return c - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [router]);

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4">
      <div className="max-w-md w-full text-center space-y-6">
        <div className="mx-auto w-20 h-20 rounded-full bg-violet-500/20 border border-violet-500/40 flex items-center justify-center">
          <svg className="w-10 h-10 text-violet-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>

        <div>
          <p className="text-xs font-semibold tracking-widest uppercase text-violet-400 mb-2">Nuvio Links</p>
          <h1 className="text-2xl font-bold text-white">¡Suscripción activada!</h1>
          <p className="mt-2 text-slate-400 text-sm leading-relaxed">
            Tu plan está activo. Ahora podés personalizar tu página y agregar todos los bloques que quieras.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-700 bg-slate-900 p-5 text-left space-y-3">
          <p className="text-sm font-semibold text-slate-300">¿Qué podés hacer ahora?</p>
          {[
            "Agregar links, embeds de YouTube y Spotify",
            "Elegir tu tema y colores personalizados",
            "Ver analíticas de visitas y clicks",
            "Compartir tu página en redes sociales",
          ].map((item) => (
            <div key={item} className="flex items-start gap-2.5">
              <div className="w-5 h-5 rounded-full bg-violet-500/20 border border-violet-500/40 flex items-center justify-center shrink-0 mt-0.5">
                <svg className="w-3 h-3 text-violet-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <span className="text-sm text-slate-300">{item}</span>
            </div>
          ))}
        </div>

        <div className="space-y-3">
          <Link
            href="/links/dashboard"
            className="block w-full rounded-xl bg-linear-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 px-4 py-3 text-sm font-semibold text-white transition-all shadow-lg shadow-violet-500/20"
          >
            Ir al dashboard →
          </Link>
          <p className="text-xs text-slate-600">
            Redirigiendo automáticamente en {countdown}…
          </p>
        </div>
      </div>
    </div>
  );
}
