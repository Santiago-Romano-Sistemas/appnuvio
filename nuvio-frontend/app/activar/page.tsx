"use client";

import { FormEvent, Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  getCartelEstado,
  activarCartelPublic,
  buscarGoogleLugarPublic,
  type CartelTipo,
  type CartelGoogleResultado,
} from "@/lib/api";

const CODIGO_RE = /^[A-Z0-9]{6}$/;
function limpiarCodigo(v: string) {
  return v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}

const CAMPO_POR_TIPO: Record<Exclude<CartelTipo, "MENU">, { emoji: string; label: string; placeholder: string; hint?: string; inputMode?: "tel" | "text" }> = {
  GOOGLE: { emoji: "⭐", label: "Tu negocio en Google", placeholder: "", hint: "" },
  WHATSAPP: { emoji: "💬", label: "Tu número de WhatsApp", placeholder: "5491122223333", hint: "Con código de país, sin el 0 ni el 15.", inputMode: "tel" },
  INSTAGRAM: { emoji: "📸", label: "Tu usuario de Instagram", placeholder: "minegocio", hint: "" },
  FACEBOOK: { emoji: "📘", label: "Tu página de Facebook", placeholder: "minegocio", hint: "El nombre de tu página, o pegá el link." },
  LINK: { emoji: "🔗", label: "El link de tu cartel", placeholder: "https://...", hint: "A dónde querés que lleve el QR." },
};

function ActivarContent() {
  const searchParams = useSearchParams();
  const [dark] = useState(true);

  const [codigo, setCodigo] = useState("");
  const [codigoInput, setCodigoInput] = useState("");
  const [pagina, setPagina] = useState<"cargando" | "sinCodigo" | "inexistente" | "yaActivado" | "libre" | "exito">("cargando");
  const [tipo, setTipo] = useState<CartelTipo | null>(null);
  const [negocioActivado, setNegocioActivado] = useState<string | null>(null);

  const [valor, setValor] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [negocio, setNegocio] = useState("");
  const [email, setEmail] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Búsqueda de Google
  const [googleQuery, setGoogleQuery] = useState("");
  const [googleResultados, setGoogleResultados] = useState<CartelGoogleResultado[]>([]);
  const [googleSeleccionado, setGoogleSeleccionado] = useState<CartelGoogleResultado | null>(null);
  const [googleDisponible, setGoogleDisponible] = useState(true);
  const [pegarLinkGoogle, setPegarLinkGoogle] = useState(false);
  const [buscandoGoogle, setBuscandoGoogle] = useState(false);

  const [resultado, setResultado] = useState<{ pin: string; destino: string } | null>(null);

  async function consultarEstado(c: string) {
    setPagina("cargando");
    try {
      const r = await getCartelEstado(c);
      if (r.estado === "inexistente") { setPagina("inexistente"); return; }
      setTipo(r.tipo);
      if (r.estado === "activado") { setNegocioActivado(r.negocio); setPagina("yaActivado"); return; }
      setPagina("libre");
    } catch {
      setPagina("inexistente");
    }
  }

  useEffect(() => {
    const c = limpiarCodigo(searchParams.get("c") || "");
    if (CODIGO_RE.test(c)) { setCodigo(c); consultarEstado(c); }
    else setPagina("sinCodigo");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleSubmitCodigo(e: FormEvent) {
    e.preventDefault();
    const c = limpiarCodigo(codigoInput);
    if (!CODIGO_RE.test(c)) { setError("Ese código no es válido. Fijate el que figura en tu cartel."); return; }
    setError(null);
    setCodigo(c);
    consultarEstado(c);
  }

  // Autocompletar de Google (debounced)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (tipo !== "GOOGLE" || pegarLinkGoogle || googleQuery.trim().length < 2) { setGoogleResultados([]); return; }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setBuscandoGoogle(true);
      try {
        const r = await buscarGoogleLugarPublic(codigo, googleQuery.trim());
        setGoogleResultados(r.resultados);
      } catch {
        // La búsqueda no está disponible (todavía no hay API key, o falló) — caemos al link pegado sin romper el flujo.
        setGoogleDisponible(false);
        setPegarLinkGoogle(true);
      } finally {
        setBuscandoGoogle(false);
      }
    }, 350);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [googleQuery, tipo, pegarLinkGoogle, codigo]);

  async function handleActivar(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const valorFinal = tipo === "GOOGLE" && !pegarLinkGoogle ? (googleSeleccionado?.placeId ?? "") : valor.trim();
    if (!valorFinal) { setError(tipo === "GOOGLE" && !pegarLinkGoogle ? "Buscá y elegí tu negocio." : "Completá este dato."); return; }
    if (!negocio.trim()) { setError("Contanos el nombre de tu negocio."); return; }
    if (!email.trim()) { setError("Dejanos tu email — lo vas a necesitar si perdés el PIN."); return; }

    try {
      setEnviando(true);
      const r = await activarCartelPublic(codigo, {
        valorRaw: valorFinal,
        mensajeRaw: tipo === "WHATSAPP" ? mensaje.trim() || undefined : undefined,
        negocio: negocio.trim(),
        email: email.trim(),
      });
      setResultado(r);
      setPagina("exito");
    } catch (err: any) {
      setError(err?.message || "Algo salió mal. Probá de nuevo.");
    } finally {
      setEnviando(false);
    }
  }

  function copiarPin() {
    if (!resultado) return;
    navigator.clipboard.writeText(resultado.pin);
  }

  const cardCls = `relative w-full max-w-105 mx-4 rounded-2xl border shadow-2xl p-8 transition-all duration-300 ${
    dark ? "bg-slate-900/80 border-slate-700/60 backdrop-blur-xl shadow-black/50" : "bg-white/90 border-slate-200/80 backdrop-blur-xl"
  }`;
  const inputCls = `w-full rounded-xl border px-4 py-3 text-base outline-none transition-all duration-150 ${
    dark
      ? "bg-slate-800/80 border-slate-700 text-white placeholder-slate-500 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
      : "bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/20"
  }`;
  const labelCls = `block text-sm font-medium mb-1.5 ${dark ? "text-slate-300" : "text-slate-700"}`;
  const hintCls = `text-xs mt-1.5 ${dark ? "text-slate-500" : "text-slate-400"}`;

  return (
    <div className={`min-h-screen flex items-center justify-center relative overflow-hidden py-10 ${dark ? "bg-slate-950" : "bg-slate-100"}`}>
      <div className="absolute inset-0 pointer-events-none">
        <div className={`absolute -top-48 -right-48 w-125 h-125 rounded-full blur-3xl ${dark ? "bg-indigo-600/25" : "bg-indigo-300/40"}`} />
        <div className={`absolute -bottom-48 -left-48 w-125 h-125 rounded-full blur-3xl ${dark ? "bg-violet-600/20" : "bg-violet-300/30"}`} />
      </div>

      <div className={cardCls}>
        <div className="flex items-center gap-3 mb-7">
          <div className="h-10 w-10 rounded-xl overflow-hidden bg-white shadow-md shadow-indigo-500/20 shrink-0">
            <img src="/nuvio-icon.png" alt="Nuvio" className="h-full w-full object-contain" />
          </div>
          <div>
            <p className={`font-bold tracking-tight leading-none ${dark ? "text-white" : "text-slate-900"}`}>Activá tu cartel</p>
            <p className={`text-xs mt-0.5 ${dark ? "text-slate-400" : "text-slate-500"}`}>Nuvio Studio</p>
          </div>
        </div>

        {pagina === "cargando" && (
          <p className={`text-sm text-center py-8 ${dark ? "text-slate-400" : "text-slate-500"}`}>Buscando tu cartel...</p>
        )}

        {pagina === "sinCodigo" && (
          <form onSubmit={handleSubmitCodigo} className="space-y-4">
            <div>
              <label className={labelCls}>Escribí el código de tu cartel</label>
              <input
                autoFocus
                className={`${inputCls} text-center text-2xl font-mono font-bold tracking-[0.3em]`}
                value={codigoInput}
                onChange={(e) => setCodigoInput(limpiarCodigo(e.target.value))}
                placeholder="ABCD12"
                maxLength={6}
              />
              <p className={hintCls}>Está impreso en la parte de atrás de tu cartel.</p>
            </div>
            {error && <p className="text-sm text-red-400">{error}</p>}
            <button type="submit" className="w-full rounded-xl bg-linear-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 transition-all px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25">
              Buscar mi cartel
            </button>
          </form>
        )}

        {pagina === "inexistente" && (
          <div className="text-center py-4">
            <div className="text-5xl mb-3">🤔</div>
            <h1 className={`text-lg font-bold mb-2 ${dark ? "text-white" : "text-slate-900"}`}>No encontramos ese código</h1>
            <p className={`text-sm mb-6 ${dark ? "text-slate-400" : "text-slate-500"}`}>
              Revisá que esté bien escrito. Si el problema sigue, escribinos por WhatsApp.
            </p>
            <button
              onClick={() => { setPagina("sinCodigo"); setCodigoInput(""); }}
              className="rounded-xl bg-indigo-600 hover:bg-indigo-500 transition-colors px-5 py-2.5 text-sm font-semibold text-white"
            >
              Probar con otro código
            </button>
          </div>
        )}

        {pagina === "yaActivado" && (
          <div className="text-center py-4">
            <div className="text-5xl mb-3">✅</div>
            <h1 className={`text-lg font-bold mb-2 ${dark ? "text-white" : "text-slate-900"}`}>Este cartel ya está activado</h1>
            <p className={`text-sm mb-6 ${dark ? "text-slate-400" : "text-slate-500"}`}>
              {negocioActivado ? <>Pertenece a <strong>{negocioActivado}</strong>. </> : null}
              Si es tuyo y querés cambiar el link, entrá con tu código y tu PIN.
            </p>
            <Link
              href={`/mi-cartel?c=${codigo}`}
              className="inline-block rounded-xl bg-indigo-600 hover:bg-indigo-500 transition-colors px-5 py-2.5 text-sm font-semibold text-white"
            >
              Ir a mi cartel →
            </Link>
          </div>
        )}

        {pagina === "libre" && tipo && (
          <form onSubmit={handleActivar} className="space-y-4">
            <div>
              <h1 className={`text-lg font-bold mb-1 ${dark ? "text-white" : "text-slate-900"}`}>¿A dónde querés que lleve tu cartel?</h1>
              <p className={`text-sm ${dark ? "text-slate-400" : "text-slate-500"}`}>Código {codigo}</p>
            </div>

            {tipo === "GOOGLE" ? (
              <div>
                <label className={labelCls}>⭐ Buscá tu negocio en Google</label>
                {googleSeleccionado ? (
                  <div className={`flex items-center justify-between rounded-xl border px-4 py-3 ${dark ? "border-emerald-700/50 bg-emerald-950/30" : "border-emerald-300 bg-emerald-50"}`}>
                    <div>
                      <p className={`text-sm font-semibold ${dark ? "text-emerald-300" : "text-emerald-700"}`}>{googleSeleccionado.nombre}</p>
                      {googleSeleccionado.direccion && <p className={`text-xs mt-0.5 ${dark ? "text-slate-400" : "text-slate-500"}`}>{googleSeleccionado.direccion}</p>}
                    </div>
                    <button type="button" onClick={() => setGoogleSeleccionado(null)} className="text-xs text-red-400 hover:underline shrink-0 ml-2">Cambiar</button>
                  </div>
                ) : pegarLinkGoogle ? (
                  <>
                    <input
                      className={inputCls}
                      value={valor}
                      onChange={(e) => setValor(e.target.value)}
                      placeholder="Pegá el link de tu negocio en Google Maps"
                    />
                    <p className={hintCls}>
                      Buscalo en Google Maps, tocá &quot;Compartir&quot; y copiá el link.
                      {googleDisponible && (
                        <button type="button" onClick={() => setPegarLinkGoogle(false)} className="text-indigo-400 hover:underline ml-1">Volver a buscar</button>
                      )}
                    </p>
                  </>
                ) : (
                  <>
                    <input
                      className={inputCls}
                      value={googleQuery}
                      onChange={(e) => setGoogleQuery(e.target.value)}
                      placeholder="Escribí el nombre de tu negocio..."
                    />
                    {buscandoGoogle && <p className={hintCls}>Buscando...</p>}
                    {googleResultados.length > 0 && (
                      <div className={`mt-1.5 rounded-xl border overflow-hidden ${dark ? "border-slate-700" : "border-slate-200"}`}>
                        {googleResultados.map((r) => (
                          <button
                            key={r.placeId}
                            type="button"
                            onClick={() => { setGoogleSeleccionado(r); setGoogleResultados([]); }}
                            className={`block w-full text-left px-4 py-3 border-b last:border-b-0 ${dark ? "border-slate-800 hover:bg-slate-800" : "border-slate-100 hover:bg-slate-50"}`}
                          >
                            <p className={`text-sm font-medium ${dark ? "text-slate-100" : "text-slate-800"}`}>{r.nombre}</p>
                            {r.direccion && <p className={`text-xs ${dark ? "text-slate-500" : "text-slate-400"}`}>{r.direccion}</p>}
                          </button>
                        ))}
                      </div>
                    )}
                    <button type="button" onClick={() => setPegarLinkGoogle(true)} className={`${hintCls} text-indigo-400 hover:underline`}>
                      ¿No lo encontrás? Pegá el link de tu Google Maps
                    </button>
                  </>
                )}
              </div>
            ) : tipo !== "MENU" ? (
              <div>
                <label className={labelCls}>{CAMPO_POR_TIPO[tipo].emoji} {CAMPO_POR_TIPO[tipo].label}</label>
                <input
                  className={inputCls}
                  inputMode={CAMPO_POR_TIPO[tipo].inputMode}
                  value={valor}
                  onChange={(e) => setValor(e.target.value)}
                  placeholder={CAMPO_POR_TIPO[tipo].placeholder}
                />
                {CAMPO_POR_TIPO[tipo].hint && <p className={hintCls}>{CAMPO_POR_TIPO[tipo].hint}</p>}
              </div>
            ) : null}

            {tipo === "WHATSAPP" && (
              <div>
                <label className={labelCls}>💬 Mensaje inicial (opcional)</label>
                <input className={inputCls} value={mensaje} onChange={(e) => setMensaje(e.target.value)} placeholder="Hola! Quiero hacer un pedido" />
              </div>
            )}

            <div>
              <label className={labelCls}>🏪 Nombre de tu negocio</label>
              <input className={inputCls} value={negocio} onChange={(e) => setNegocio(e.target.value)} placeholder="Ej: Kiosco Don Pepe" />
            </div>

            <div>
              <label className={labelCls}>📧 Tu email</label>
              <input type="email" inputMode="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@email.com" />
              <p className={hintCls}>Ahí te mandamos el PIN para volver a cambiar el link cuando quieras.</p>
            </div>

            {error && (
              <div className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-3 text-sm text-red-400">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={enviando}
              className="w-full mt-1 rounded-xl bg-linear-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60 transition-all px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25"
            >
              {enviando ? "Activando..." : "Activar mi cartel"}
            </button>
          </form>
        )}

        {pagina === "exito" && resultado && (
          <div className="text-center py-2">
            <div className="text-5xl mb-3">🎉</div>
            <h1 className={`text-lg font-bold mb-2 ${dark ? "text-white" : "text-slate-900"}`}>¡Listo! Tu cartel ya funciona</h1>
            <p className={`text-sm mb-5 ${dark ? "text-slate-400" : "text-slate-500"}`}>
              Guardá este PIN: lo vas a necesitar para volver a cambiar el link. También te lo mandamos por mail.
            </p>

            <div className={`rounded-xl border p-4 mb-5 ${dark ? "border-slate-700 bg-slate-800/60" : "border-slate-200 bg-slate-50"}`}>
              <p className={`text-xs uppercase tracking-wide mb-1 ${dark ? "text-slate-500" : "text-slate-400"}`}>Tu PIN</p>
              <p className="text-3xl font-bold font-mono tracking-[0.2em] text-indigo-400 mb-2">{resultado.pin}</p>
              <button onClick={copiarPin} className="text-xs text-indigo-400 hover:underline">Copiar PIN</button>
            </div>

            <div className="space-y-2.5">
              <a
                href={`/r/${codigo}`}
                target="_blank"
                rel="noreferrer"
                className="block w-full rounded-xl bg-indigo-600 hover:bg-indigo-500 transition-colors px-4 py-3 text-sm font-semibold text-white"
              >
                Probar mi cartel →
              </a>
              <a
                href="https://wa.me/5491173713810?text=Hola%2C%20activ%C3%A9%20mi%20cartel%20y%20quiero%20saber%20m%C3%A1s%20de%20Nuvio"
                target="_blank"
                rel="noreferrer"
                className={`block w-full rounded-xl border px-4 py-3 text-sm font-medium transition-colors ${dark ? "border-slate-700 text-slate-300 hover:bg-slate-800" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}
              >
                ¿Querés que el mismo cartel muestre tu menú digital? Conocé Nuvio
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ActivarPage() {
  return (
    <Suspense>
      <ActivarContent />
    </Suspense>
  );
}
