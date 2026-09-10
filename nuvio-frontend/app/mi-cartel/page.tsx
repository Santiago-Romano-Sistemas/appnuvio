"use client";

import { FormEvent, Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  getCartelEstado,
  accederCartelPublic,
  editarCartelPropio,
  recuperarPinCartel,
  type CartelTipo,
  type CartelPropio,
} from "@/lib/api";
import { BuscadorGoogle } from "@/components/carteles/BuscadorGoogle";

const CODIGO_RE = /^[A-Z0-9]{6}$/;
function limpiarCodigo(v: string) {
  return v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}

const CAMPO_POR_TIPO: Record<Exclude<CartelTipo, "MENU">, { emoji: string; label: string; placeholder: string; inputMode?: "tel" | "text" }> = {
  GOOGLE: { emoji: "⭐", label: "Place ID o link de tu Google Maps", placeholder: "" },
  WHATSAPP: { emoji: "💬", label: "Tu número de WhatsApp", placeholder: "5491122223333", inputMode: "tel" },
  INSTAGRAM: { emoji: "📸", label: "Tu usuario de Instagram", placeholder: "minegocio" },
  FACEBOOK: { emoji: "📘", label: "Tu página de Facebook", placeholder: "minegocio" },
  LINK: { emoji: "🔗", label: "El link de tu cartel", placeholder: "https://..." },
};

function MiCartelContent() {
  const searchParams = useSearchParams();
  const [dark] = useState(true);

  const [codigo, setCodigo] = useState("");
  const [codigoInput, setCodigoInput] = useState("");
  const [pin, setPin] = useState("");
  const [pagina, setPagina] = useState<"sinCodigo" | "pidiendoPin" | "inexistente" | "libre" | "editando">("sinCodigo");
  const [error, setError] = useState<string | null>(null);
  const [ingresando, setIngresando] = useState(false);

  const [token, setToken] = useState<string | null>(null);
  const [cartel, setCartel] = useState<CartelPropio | null>(null);
  const [valor, setValor] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [negocio, setNegocio] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [guardadoOk, setGuardadoOk] = useState(false);

  const [pidiendoRecupero, setPidiendoRecupero] = useState(false);
  const [emailRecupero, setEmailRecupero] = useState("");
  const [mensajeRecupero, setMensajeRecupero] = useState<string | null>(null);

  useEffect(() => {
    const c = limpiarCodigo(searchParams.get("c") || "");
    if (CODIGO_RE.test(c)) {
      setCodigo(c);
      getCartelEstado(c).then((r) => {
        setPagina(r.estado === "activado" ? "pidiendoPin" : r.estado === "libre" ? "libre" : "inexistente");
      }).catch(() => setPagina("inexistente"));
    }
  }, [searchParams]);

  function handleSubmitCodigo(e: FormEvent) {
    e.preventDefault();
    const c = limpiarCodigo(codigoInput);
    if (!CODIGO_RE.test(c)) { setError("Ese código no es válido."); return; }
    setError(null);
    setCodigo(c);
    getCartelEstado(c).then((r) => {
      setPagina(r.estado === "activado" ? "pidiendoPin" : r.estado === "libre" ? "libre" : "inexistente");
    }).catch(() => setPagina("inexistente"));
  }

  async function handleAcceder(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!/^\d{6}$/.test(pin)) { setError("El PIN tiene 6 números."); return; }
    try {
      setIngresando(true);
      const r = await accederCartelPublic(codigo, pin);
      setToken(r.token);
      setCartel(r.cartel);
      // En GOOGLE el campo arranca vacío a propósito: el buscador espera que
      // se elija un negocio, y precargarlo con el Place ID viejo haría creer
      // que ese texto es editable a mano.
      setValor(r.cartel.tipo === "GOOGLE" ? "" : (r.cartel.valorRaw ?? ""));
      setMensaje(r.cartel.mensajeRaw ?? "");
      setNegocio(r.cartel.negocio ?? "");
      setPagina("editando");
    } catch (err: any) {
      setError(err?.message || "No pudimos verificar el PIN.");
    } finally {
      setIngresando(false);
    }
  }

  async function handleGuardar(e: FormEvent) {
    e.preventDefault();
    if (!token || !cartel) return;
    setError(null);
    setGuardadoOk(false);
    if (!valor.trim()) {
      setError(cartel.tipo === "GOOGLE" ? "Buscá y elegí tu negocio." : "Completá este dato.");
      return;
    }
    if (!negocio.trim()) { setError("Contanos el nombre de tu negocio."); return; }
    try {
      setGuardando(true);
      const r = await editarCartelPropio(codigo, token, {
        valorRaw: valor.trim(),
        mensajeRaw: cartel.tipo === "WHATSAPP" ? mensaje.trim() || undefined : undefined,
        negocio: negocio.trim(),
      });
      setCartel((prev) => (prev ? { ...prev, ...r.cartel } : prev));
      setGuardadoOk(true);
    } catch (err: any) {
      setError(err?.message || "No pudimos guardar los cambios.");
    } finally {
      setGuardando(false);
    }
  }

  async function handleRecuperar(e: FormEvent) {
    e.preventDefault();
    setMensajeRecupero(null);
    try {
      const r = await recuperarPinCartel(codigo, emailRecupero.trim());
      setMensajeRecupero(r.message);
    } catch (err: any) {
      setMensajeRecupero(err?.message || "Algo salió mal.");
    }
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
  const hintCls = `mt-1.5 text-xs ${dark ? "text-slate-500" : "text-slate-400"}`;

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
            <p className={`font-bold tracking-tight leading-none ${dark ? "text-white" : "text-slate-900"}`}>Mi cartel</p>
            <p className={`text-xs mt-0.5 ${dark ? "text-slate-400" : "text-slate-500"}`}>Nuvio Studio</p>
          </div>
        </div>

        {pagina === "sinCodigo" && (
          <form onSubmit={handleSubmitCodigo} className="space-y-4">
            <div>
              <label className={labelCls}>Código de tu cartel</label>
              <input
                autoFocus
                className={`${inputCls} text-center text-2xl font-mono font-bold tracking-[0.3em]`}
                value={codigoInput}
                onChange={(e) => setCodigoInput(limpiarCodigo(e.target.value))}
                placeholder="ABCD12"
                maxLength={6}
              />
            </div>
            {error && <p className="text-sm text-red-400">{error}</p>}
            <button type="submit" className="w-full rounded-xl bg-linear-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 transition-all px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25">
              Continuar
            </button>
          </form>
        )}

        {pagina === "inexistente" && (
          <div className="text-center py-4">
            <div className="text-5xl mb-3">🤔</div>
            <h1 className={`text-lg font-bold mb-2 ${dark ? "text-white" : "text-slate-900"}`}>No encontramos ese cartel</h1>
            <button onClick={() => { setPagina("sinCodigo"); setCodigoInput(""); }} className="rounded-xl bg-indigo-600 hover:bg-indigo-500 transition-colors px-5 py-2.5 text-sm font-semibold text-white">
              Probar de nuevo
            </button>
          </div>
        )}

        {pagina === "libre" && (
          <div className="text-center py-4">
            <div className="text-5xl mb-3">🔓</div>
            <h1 className={`text-lg font-bold mb-2 ${dark ? "text-white" : "text-slate-900"}`}>Este cartel todavía no fue activado</h1>
            <p className={`text-sm mb-6 ${dark ? "text-slate-400" : "text-slate-500"}`}>Activalo primero para poder gestionarlo.</p>
            <a href={`/activar?c=${codigo}`} className="inline-block rounded-xl bg-indigo-600 hover:bg-indigo-500 transition-colors px-5 py-2.5 text-sm font-semibold text-white">
              Activar mi cartel →
            </a>
          </div>
        )}

        {pagina === "pidiendoPin" && (
          <>
            <form onSubmit={handleAcceder} className="space-y-4">
              <p className={`text-sm ${dark ? "text-slate-400" : "text-slate-500"}`}>Cartel {codigo}</p>
              <div>
                <label className={labelCls}>Tu PIN</label>
                <input
                  autoFocus
                  inputMode="numeric"
                  className={`${inputCls} text-center text-2xl font-mono font-bold tracking-[0.3em]`}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="••••••"
                  maxLength={6}
                />
              </div>
              {error && <p className="text-sm text-red-400">{error}</p>}
              <button type="submit" disabled={ingresando} className="w-full rounded-xl bg-linear-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60 transition-all px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25">
                {ingresando ? "Verificando..." : "Entrar"}
              </button>
            </form>

            <div className="mt-5 text-center">
              {!pidiendoRecupero ? (
                <button onClick={() => setPidiendoRecupero(true)} className={`text-xs ${dark ? "text-slate-500 hover:text-slate-300" : "text-slate-400 hover:text-slate-600"}`}>
                  Olvidé mi PIN
                </button>
              ) : (
                <form onSubmit={handleRecuperar} className="space-y-2.5 text-left mt-3">
                  <label className={labelCls}>Tu email</label>
                  <input type="email" className={inputCls} value={emailRecupero} onChange={(e) => setEmailRecupero(e.target.value)} placeholder="tu@email.com" />
                  {mensajeRecupero ? (
                    <p className="text-xs text-emerald-400">{mensajeRecupero}</p>
                  ) : (
                    <button type="submit" className={`w-full rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors ${dark ? "border-slate-700 text-slate-300 hover:bg-slate-800" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}>
                      Mandarme un PIN nuevo
                    </button>
                  )}
                </form>
              )}
            </div>
          </>
        )}

        {pagina === "editando" && cartel && cartel.tipo !== "MENU" && (
          <form onSubmit={handleGuardar} className="space-y-4">
            <div className={`rounded-xl border px-4 py-3 ${dark ? "border-slate-700 bg-slate-800/60" : "border-slate-200 bg-slate-50"}`}>
              <p className={`text-xs ${dark ? "text-slate-400" : "text-slate-500"}`}>Tu cartel se escaneó</p>
              <p className="text-2xl font-bold text-indigo-400">{cartel.escaneos} {cartel.escaneos === 1 ? "vez" : "veces"}</p>
            </div>

            {/* Google tiene su propio buscador — el mismo de la activación.
                Antes acá había un input suelto donde había que pegar el Place
                ID a mano, que es justo el dato que la búsqueda resuelve sola. */}
            {cartel.tipo === "GOOGLE" ? (
              <BuscadorGoogle
                codigo={codigo}
                valorActual={cartel.valorRaw ?? undefined}
                onChange={setValor}
                dark={dark}
                inputCls={inputCls}
                labelCls={labelCls}
                hintCls={hintCls}
              />
            ) : (
              <div>
                <label className={labelCls}>{CAMPO_POR_TIPO[cartel.tipo].emoji} {CAMPO_POR_TIPO[cartel.tipo].label}</label>
                <input
                  className={inputCls}
                  inputMode={CAMPO_POR_TIPO[cartel.tipo].inputMode}
                  value={valor}
                  onChange={(e) => setValor(e.target.value)}
                  placeholder={CAMPO_POR_TIPO[cartel.tipo].placeholder}
                />
              </div>
            )}

            {cartel.tipo === "WHATSAPP" && (
              <div>
                <label className={labelCls}>💬 Mensaje inicial (opcional)</label>
                <input className={inputCls} value={mensaje} onChange={(e) => setMensaje(e.target.value)} placeholder="Hola! Quiero hacer un pedido" />
              </div>
            )}

            <div>
              <label className={labelCls}>🏪 Nombre de tu negocio</label>
              <input className={inputCls} value={negocio} onChange={(e) => setNegocio(e.target.value)} placeholder="Ej: Kiosco Don Pepe" />
            </div>

            {error && (
              <div className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-3 text-sm text-red-400">{error}</div>
            )}
            {guardadoOk && (
              <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-3 text-sm text-emerald-400">
                Guardado. Tu cartel ya lleva al nuevo link.
              </div>
            )}

            <button type="submit" disabled={guardando} className="w-full rounded-xl bg-linear-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60 transition-all px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25">
              {guardando ? "Guardando..." : "Guardar cambios"}
            </button>

            <a
              href={`/r/${codigo}`}
              target="_blank"
              rel="noreferrer"
              className={`block text-center text-xs ${dark ? "text-slate-500 hover:text-slate-300" : "text-slate-400 hover:text-slate-600"}`}
            >
              Probar mi cartel →
            </a>
          </form>
        )}
      </div>
    </div>
  );
}

export default function MiCartelPage() {
  return (
    <Suspense>
      <MiCartelContent />
    </Suspense>
  );
}
