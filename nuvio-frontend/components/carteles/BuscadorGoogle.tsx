"use client";

// Buscador de negocios en Google para los carteles de reseñas.
//
// Vive acá y no dentro de /activar porque hacen falta los dos flujos: la
// activación inicial y el cambio de link desde /mi-cartel. Antes, editar con
// el PIN caía en un input de texto crudo donde había que pegar un Place ID a
// mano — el mismo dato que en la activación se elegía de una lista.
//
// El componente se encarga de todo su estado (query, resultados, selección,
// modo "pegar link") y avisa hacia afuera con un único string: el Place ID
// elegido, o el link pegado si la búsqueda no sirvió.

import { useEffect, useRef, useState } from "react";
import { buscarGoogleLugarPublic, type CartelGoogleResultado } from "@/lib/api";

type Props = {
  /** Cartel desde el que se busca (endpoint público de carteles). */
  codigo?: string;
  /**
   * Búsqueda alternativa. La usa el panel del dueño, que busca por su sesión y
   * no por un código de cartel. Si viene, tiene prioridad sobre `codigo`.
   */
  buscar?: (q: string) => Promise<{ resultados: CartelGoogleResultado[] }>;
  /** Avisa el lugar elegido completo (el panel guarda también el nombre). */
  onSeleccionar?: (lugar: CartelGoogleResultado | null) => void;
  /** Oculta la vía de "pegar el link": el menú necesita un place_id real. */
  sinLinkPegado?: boolean;
  /** Lo que ya tiene cargado el cartel, para mostrarlo como referencia. */
  valorActual?: string;
  onChange: (valor: string) => void;
  dark: boolean;
  inputCls: string;
  labelCls: string;
  hintCls: string;
  label?: string;
};

export function BuscadorGoogle({
  codigo,
  buscar,
  onSeleccionar,
  sinLinkPegado = false,
  valorActual,
  onChange,
  dark,
  inputCls,
  labelCls,
  hintCls,
  label = "⭐ Buscá tu negocio en Google",
}: Props) {
  const [query, setQuery] = useState("");
  const [resultados, setResultados] = useState<CartelGoogleResultado[]>([]);
  const [seleccionado, setSeleccionado] = useState<CartelGoogleResultado | null>(null);
  const [disponible, setDisponible] = useState(true);
  const [pegarLink, setPegarLink] = useState(false);
  const [linkPegado, setLinkPegado] = useState("");
  const [buscando, setBuscando] = useState(false);

  // `buscar` se lee desde un ref y NO va en las dependencias del efecto: si el
  // padre la pasa inline, cada render crea una función nueva, el efecto se
  // vuelve a disparar al actualizar los resultados, y eso termina en búsquedas
  // en loop contra la Places API, que se cobra por request.
  const buscarRef = useRef(buscar);
  buscarRef.current = buscar;

  // Debounce: cada tecla no puede ser una llamada a la Places API, que se
  // cobra por request.
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (pegarLink || query.trim().length < 2) { setResultados([]); return; }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setBuscando(true);
      try {
        const r = buscarRef.current
          ? await buscarRef.current(query.trim())
          : await buscarGoogleLugarPublic(codigo ?? "", query.trim());
        setResultados(r.resultados);
      } catch {
        // La búsqueda no está disponible (sin API key, o falló): caemos al
        // link pegado en vez de dejar al comercio sin forma de seguir.
        setDisponible(false);
        if (!sinLinkPegado) setPegarLink(true);
      } finally {
        setBuscando(false);
      }
    }, 350);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [query, pegarLink, codigo, sinLinkPegado]);

  function elegir(r: CartelGoogleResultado) {
    setSeleccionado(r);
    setResultados([]);
    onChange(r.placeId);
    onSeleccionar?.(r);
  }

  function limpiar() {
    setSeleccionado(null);
    setQuery("");
    onChange("");
    onSeleccionar?.(null);
  }

  function escribirLink(v: string) {
    setLinkPegado(v);
    onChange(v.trim());
  }

  return (
    <div>
      <label className={labelCls}>{label}</label>

      {seleccionado ? (
        <div className={`flex items-center justify-between rounded-xl border px-4 py-3 ${
          dark ? "border-emerald-700/50 bg-emerald-950/30" : "border-emerald-300 bg-emerald-50"
        }`}>
          <div className="min-w-0">
            <p className={`text-sm font-semibold truncate ${dark ? "text-emerald-300" : "text-emerald-700"}`}>{seleccionado.nombre}</p>
            {seleccionado.direccion && (
              <p className={`text-xs mt-0.5 truncate ${dark ? "text-slate-400" : "text-slate-500"}`}>{seleccionado.direccion}</p>
            )}
          </div>
          <button type="button" onClick={limpiar} className="text-xs text-red-400 hover:underline shrink-0 ml-2">
            Cambiar
          </button>
        </div>
      ) : pegarLink ? (
        <>
          <input
            type="url"
            name="link-google-maps"
            autoComplete="off"
            data-1p-ignore
            data-lpignore="true"
            className={inputCls}
            value={linkPegado}
            onChange={(e) => escribirLink(e.target.value)}
            placeholder="Pegá el link de tu negocio en Google Maps"
          />
          <p className={hintCls}>
            Buscalo en Google Maps, tocá &quot;Compartir&quot; y copiá el link.
            {disponible && (
              <button
                type="button"
                onClick={() => { setPegarLink(false); setLinkPegado(""); onChange(""); }}
                className="text-indigo-400 hover:underline ml-1"
              >
                Volver a buscar
              </button>
            )}
          </p>
        </>
      ) : (
        <>
          {/* Sin estos atributos Chrome lo toma por el campo de usuario (en las
              pantallas donde hay contraseña o email cerca) y le autocompleta
              el mail guardado. type="search" + autoComplete="off" + un name que
              no parezca de login lo sacan del radar del autocompletado. */}
          <input
            type="search"
            name="buscar-negocio-google"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            data-1p-ignore
            data-lpignore="true"
            className={inputCls}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ej: Pizzería Don Pepe, Palermo"
          />
          {buscando && <p className={hintCls}>Buscando...</p>}

          {resultados.length > 0 && (
            <div className={`mt-1.5 rounded-xl border overflow-hidden ${dark ? "border-slate-700" : "border-slate-200"}`}>
              {resultados.map((r) => (
                <button
                  key={r.placeId}
                  type="button"
                  onClick={() => elegir(r)}
                  className={`block w-full text-left px-4 py-3 border-b last:border-b-0 ${
                    dark ? "border-slate-800 hover:bg-slate-800" : "border-slate-100 hover:bg-slate-50"
                  }`}
                >
                  <p className={`text-sm font-medium ${dark ? "text-slate-100" : "text-slate-800"}`}>{r.nombre}</p>
                  {r.direccion && <p className={`text-xs ${dark ? "text-slate-500" : "text-slate-400"}`}>{r.direccion}</p>}
                </button>
              ))}
            </div>
          )}

          {/* Solo al editar: recordar a qué apunta hoy, para que quede claro
              que buscar de nuevo lo reemplaza. */}
          {valorActual && (
            <p className={hintCls}>
              Ahora apunta a: <span className="font-mono break-all">{valorActual}</span>
            </p>
          )}

          {!sinLinkPegado && (
            <button type="button" onClick={() => setPegarLink(true)} className={`${hintCls} text-indigo-400 hover:underline`}>
              ¿No lo encontrás? Pegá el link de tu Google Maps
            </button>
          )}
          {sinLinkPegado && !disponible && (
            <p className={`${hintCls} text-amber-400`}>La búsqueda de Google no está disponible ahora. Probá de nuevo más tarde.</p>
          )}
        </>
      )}
    </div>
  );
}
