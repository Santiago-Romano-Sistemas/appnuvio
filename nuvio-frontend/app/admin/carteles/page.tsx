"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { PageShell } from "@/components/layout/PageShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { useTheme } from "@/context/ThemeContext";
import { notify } from "@/lib/notify";
import {
  adminGenerarLoteCarteles,
  adminListLotesCarteles,
  adminListCarteles,
  adminBuscarNegociosCartel,
  adminUpdateCartel,
  adminExportCartelesCsv,
  adminRegenerarPinCartel,
  adminDownloadCartelSvg,
  adminDeleteCartel,
  adminResetearCartel,
  adminAccionesEnLote,
  MEDIDAS_CARTEL,
  type MedidaCartel,
  adminDownloadCartelQrPng,
  type Cartel,
  type CartelTipo,
  type CartelLote,
  type CartelNegocio,
} from "@/lib/api";

type StoredUser = { id: number; name: string; email: string; role: "SUPERADMIN" | "CLIENT_OWNER" };

const TIPOS: { value: CartelTipo; label: string; emoji: string }[] = [
  { value: "GOOGLE", label: "Google Reseñas", emoji: "⭐" },
  { value: "WHATSAPP", label: "WhatsApp", emoji: "💬" },
  { value: "INSTAGRAM", label: "Instagram", emoji: "📸" },
  { value: "FACEBOOK", label: "Facebook", emoji: "📘" },
  { value: "MENU", label: "Menú Nuvio", emoji: "🍽️" },
  { value: "LINK", label: "Link genérico", emoji: "🔗" },
];

const TIPO_LABEL: Record<CartelTipo, string> = Object.fromEntries(TIPOS.map((t) => [t.value, `${t.emoji} ${t.label}`])) as Record<CartelTipo, string>;

const TIPO_BADGE: Record<CartelTipo, string> = {
  GOOGLE: "border-amber-700/50 bg-amber-950/30 text-amber-300",
  WHATSAPP: "border-emerald-700/50 bg-emerald-950/30 text-emerald-300",
  INSTAGRAM: "border-pink-700/50 bg-pink-950/30 text-pink-300",
  FACEBOOK: "border-blue-700/50 bg-blue-950/30 text-blue-300",
  MENU: "border-indigo-700/50 bg-indigo-950/30 text-indigo-300",
  LINK: "border-slate-600 bg-slate-800/60 text-slate-300",
};

const CAMPO_POR_TIPO: Record<CartelTipo, { label: string; placeholder: string }> = {
  GOOGLE: { label: "Place ID o link de Google Maps", placeholder: "ChIJ... o https://maps.app.goo.gl/..." },
  WHATSAPP: { label: "Número con código de país", placeholder: "5491122223333" },
  INSTAGRAM: { label: "Usuario de Instagram", placeholder: "minegocio" },
  FACEBOOK: { label: "Página de Facebook", placeholder: "minegocio o https://facebook.com/minegocio" },
  MENU: { label: "Negocio de Nuvio", placeholder: "" },
  LINK: { label: "URL", placeholder: "https://..." },
};

// Vista previa cosmética: la validación real (y la fuente de verdad del
// destino guardado) vive en backend/lib/carteles.js — esto es solo para que
// el admin vea algo antes de guardar, no reemplaza esa validación.
function previewDestino(tipo: CartelTipo, valor: string, mensaje: string, negocioSlug?: string): string {
  const v = valor.trim();
  if (tipo === "MENU") return negocioSlug ? `.../m/${negocioSlug}` : "(elegí un negocio)";
  if (!v) return "";
  switch (tipo) {
    case "GOOGLE":
      return /^https?:\/\//i.test(v) ? v : `https://search.google.com/local/writereview?placeid=${v}`;
    case "WHATSAPP": {
      const tel = v.replace(/\D/g, "");
      const texto = mensaje.trim();
      return `https://wa.me/${tel}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;
    }
    case "INSTAGRAM":
      return `https://instagram.com/${v.replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")}`;
    case "FACEBOOK":
      return /^https?:\/\//i.test(v) ? v : `https://facebook.com/${v}`;
    case "LINK":
      return /^https?:\/\//i.test(v) ? v : `https://${v}`;
    default:
      return v;
  }
}

export default function AdminCartelesPage() {
  const router = useRouter();
  const { theme } = useTheme();
  const isLight = theme === "light";

  const [me, setMe] = useState<StoredUser | null>(null);

  const [carteles, setCarteles] = useState<Cartel[]>([]);
  const [total, setTotal] = useState(0);
  const [lotes, setLotes] = useState<CartelLote[]>([]);
  const [loading, setLoading] = useState(true);

  // Filtros
  const [filtroLote, setFiltroLote] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<"" | "libres" | "activados">("");
  const [filtroTipo, setFiltroTipo] = useState<"" | CartelTipo>("");
  const [filtroQ, setFiltroQ] = useState("");
  const [soloRevisar, setSoloRevisar] = useState(false);
  const [page, setPage] = useState(1);
  const LIMIT = 50;

  // Modal generar lote
  const [genOpen, setGenOpen] = useState(false);
  const [genCantidad, setGenCantidad] = useState("50");
  const [genLote, setGenLote] = useState("");
  const [genTipo, setGenTipo] = useState<CartelTipo>("GOOGLE");
  const [generating, setGenerating] = useState(false);
  const [genResultado, setGenResultado] = useState<string[] | null>(null);

  // Modal editar
  const [editModal, setEditModal] = useState<Cartel | null>(null);
  const [editTipo, setEditTipo] = useState<CartelTipo>("GOOGLE");
  const [editValor, setEditValor] = useState("");
  const [editMensaje, setEditMensaje] = useState("");
  const [editNegocio, setEditNegocio] = useState("");
  const [editBusiness, setEditBusiness] = useState<CartelNegocio | null>(null);
  const [editActivado, setEditActivado] = useState(false);
  const [busquedaNegocio, setBusquedaNegocio] = useState("");
  const [negociosEncontrados, setNegociosEncontrados] = useState<CartelNegocio[]>([]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [exporting, setExporting] = useState(false);
  const [regenerandoPin, setRegenerandoPin] = useState<string | null>(null);

  // Borrado: el modal guarda el cartel entero para poder mostrar en el aviso
  // qué se está por dar de baja (si está activado, cuántos escaneos tiene).
  const [borrarModal, setBorrarModal] = useState<Cartel | null>(null);
  const [borrando, setBorrando] = useState(false);

  // Reset: deja el cartel como recién salido del lote sin borrarlo, para poder
  // reutilizar el acrílico después de probarlo.
  const [resetModal, setResetModal] = useState<Cartel | null>(null);
  const [reseteando, setReseteando] = useState(false);

  // Selección múltiple. Guarda códigos y no índices: la lista se recarga con
  // cada filtro y una posición no significa lo mismo entre dos cargas.
  const [seleccion, setSeleccion] = useState<string[]>([]);
  const [accionLote, setAccionLote] = useState<"eliminar" | "resetear" | null>(null);
  const [aplicandoLote, setAplicandoLote] = useState(false);
  const [descargando, setDescargando] = useState<string | null>(null);
  const [rowMenu, setRowMenu] = useState<{ codigo: string; top: number; right: number } | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem("nuvio_user");
    const token = localStorage.getItem("nuvio_token");
    if (!raw || !token) { router.replace("/login"); return; }
    try {
      const u = JSON.parse(raw) as StoredUser;
      setMe(u);
      if (u.role !== "SUPERADMIN") router.replace("/dashboard");
    } catch { router.replace("/login"); }
  }, [router]);

  async function cargarLotes() {
    try {
      const { lotes } = await adminListLotesCarteles();
      setLotes(lotes);
    } catch { /* silencioso: no es crítico para la pantalla */ }
  }

  async function cargar() {
    try {
      setLoading(true);
      const { carteles, total } = await adminListCarteles({
        lote: filtroLote || undefined,
        estado: filtroEstado || undefined,
        tipo: filtroTipo || undefined,
        q: filtroQ || undefined,
        revisar: soloRevisar || undefined,
        page,
        limit: LIMIT,
      });
      setCarteles(carteles);
      setTotal(total);
    } catch (e: unknown) {
      notify.error((e as Error)?.message || "No se pudo cargar la lista.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (me?.role === "SUPERADMIN") { cargar(); cargarLotes(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me, filtroLote, filtroEstado, filtroTipo, soloRevisar, page]);

  const handleLogout = () => {
    ["nuvio_user", "nuvio_token", "nuvio_business_slug", "nuvio_business_id", "nuvio_business_name", "nuvio_business_logo"].forEach((k) => localStorage.removeItem(k));
    sessionStorage.removeItem("nuvio_payment_alert_shown");
    router.replace("/login");
  };

  function buscarConEnter(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") { setPage(1); cargar(); }
  }

  // ── Generar lote ─────────────────────────────────────────────────────────
  function openGenerar() {
    setGenCantidad("50");
    setGenLote("");
    setGenTipo("GOOGLE");
    setGenResultado(null);
    setGenOpen(true);
  }

  async function handleGenerar() {
    const cantidad = parseInt(genCantidad, 10);
    if (!Number.isFinite(cantidad) || cantidad < 1 || cantidad > 500) return notify.error("La cantidad tiene que ser entre 1 y 500.");
    if (!genLote.trim()) return notify.error("Ponele un nombre al lote.");
    try {
      setGenerating(true);
      const res = await adminGenerarLoteCarteles({ cantidad, lote: genLote.trim(), tipo: genTipo });
      setGenResultado(res.carteles);
      notify.success(`${res.cantidad} carteles generados`);
      await cargarLotes();
      await cargar();
    } catch (e: unknown) {
      notify.error((e as Error)?.message || "Error generando el lote.");
    } finally {
      setGenerating(false);
    }
  }

  function copiarCodigos() {
    if (!genResultado) return;
    navigator.clipboard.writeText(genResultado.join("\n"));
    notify.success("Códigos copiados");
  }

  // ── Editar ───────────────────────────────────────────────────────────────
  function openEditar(c: Cartel) {
    setEditModal(c);
    setEditTipo(c.tipo ?? "GOOGLE");
    setEditValor(c.valorRaw ?? "");
    setEditMensaje(c.mensajeRaw ?? "");
    setEditNegocio(c.negocio ?? "");
    setEditBusiness(c.business ?? null);
    setEditActivado(c.activado);
    setBusquedaNegocio("");
    setNegociosEncontrados([]);
    setFormError(null);
  }

  useEffect(() => {
    if (editTipo !== "MENU" || busquedaNegocio.trim().length < 2) { setNegociosEncontrados([]); return; }
    const t = setTimeout(() => {
      adminBuscarNegociosCartel(busquedaNegocio.trim())
        .then((r) => setNegociosEncontrados(r.negocios))
        .catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [busquedaNegocio, editTipo]);

  async function handleGuardarEdicion() {
    if (!editModal) return;
    setFormError(null);
    if (editTipo === "MENU" && !editBusiness) return setFormError("Elegí el negocio de Nuvio al que apunta el cartel.");
    if (editTipo !== "MENU" && !editValor.trim()) return setFormError("Completá el dato del cartel.");

    try {
      setSaving(true);
      const { cartel } = await adminUpdateCartel(editModal.codigo, {
        tipo: editTipo,
        valorRaw: editTipo === "MENU" ? undefined : editValor.trim(),
        mensajeRaw: editTipo === "WHATSAPP" ? (editMensaje.trim() || null) : undefined,
        negocio: editNegocio.trim() || null,
        businessId: editTipo === "MENU" ? (editBusiness?.id ?? null) : undefined,
        activado: editActivado,
      });
      notify.success("Cartel actualizado");
      setEditModal(null);
      setCarteles((prev) => prev.map((c) => (c.codigo === cartel.codigo ? { ...c, ...cartel, business: editBusiness } : c)));
      cargar();
    } catch (e: unknown) {
      setFormError((e as Error)?.message || "Error guardando los cambios.");
    } finally {
      setSaving(false);
    }
  }

  // ── Export / PIN ─────────────────────────────────────────────────────────
  async function handleExportar() {
    if (!filtroLote) return notify.error("Elegí un lote para exportar.");
    try {
      setExporting(true);
      const csv = await adminExportCartelesCsv(filtroLote);
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `carteles-${filtroLote}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: unknown) {
      notify.error((e as Error)?.message || "Error exportando el CSV.");
    } finally {
      setExporting(false);
    }
  }

  async function handleRegenerarPin(c: Cartel) {
    try {
      setRegenerandoPin(c.codigo);
      const { pin, email } = await adminRegenerarPinCartel(c.codigo);
      notify.success(email ? `PIN reenviado a ${email}` : "PIN regenerado");
      // El PIN solo se muestra una vez: si no hay mail cargado, es la única forma de dárselo al comercio.
      if (!email) window.alert(`PIN nuevo para ${c.codigo}: ${pin}\n\nEste cartel no tiene mail cargado, copiá el PIN ahora.`);
    } catch (e: unknown) {
      notify.error((e as Error)?.message || "Error regenerando el PIN.");
    } finally {
      setRegenerandoPin(null);
    }
  }

  // El link que hay que pegar en el cartel (el mismo que va al QR y al NFC):
  // siempre https://<dominio>/r/{CODIGO}, nunca el destino final.
  // Preferimos el dominio real donde está corriendo el panel: si el build de produccion
  // no trae NEXT_PUBLIC_CARTELES_BASE_URL, igual sale app.nuviostudio.com y no localhost.
  function cartelesBaseUrl() {
    const fromEnv = process.env.NEXT_PUBLIC_CARTELES_BASE_URL?.trim();
    if (fromEnv) return fromEnv.replace(/\/+$/, "");
    if (typeof window !== "undefined") return window.location.origin.replace(/\/+$/, "");
    return "http://localhost:3000";
  }
  function linkParaPegar(codigo: string) {
    return `${cartelesBaseUrl()}/r/${codigo}`;
  }

  function handleCopiarLink(c: Cartel) {
    navigator.clipboard.writeText(linkParaPegar(c.codigo));
    notify.success("Link copiado — es el que va en el QR y en el NFC");
  }

  async function handleResetear() {
    if (!resetModal) return;
    try {
      setReseteando(true);
      await adminResetearCartel(resetModal.codigo);
      notify.success(`Cartel ${resetModal.codigo} reseteado — quedó libre para activar de nuevo`);
      setResetModal(null);
      await cargar();
    } catch (e: unknown) {
      notify.error((e as Error)?.message || "Error reseteando el cartel.");
    } finally {
      setReseteando(false);
    }
  }

  // ── Selección múltiple ────────────────────────────────────────────────────
  const codigosPagina = carteles.map((c) => c.codigo);
  const seleccionEnPagina = seleccion.filter((c) => codigosPagina.includes(c));
  const todosSeleccionados = codigosPagina.length > 0 && seleccionEnPagina.length === codigosPagina.length;

  function toggleUno(codigo: string) {
    setSeleccion((prev) => (prev.includes(codigo) ? prev.filter((c) => c !== codigo) : [...prev, codigo]));
  }

  function toggleTodosPagina() {
    // Sólo toca los de la página visible: lo seleccionado en otras páginas se
    // conserva, que es lo que espera alguien que va limpiando lote por lote.
    setSeleccion((prev) =>
      todosSeleccionados
        ? prev.filter((c) => !codigosPagina.includes(c))
        : [...new Set([...prev, ...codigosPagina])]
    );
  }

  async function handleAccionLote() {
    if (!accionLote || seleccion.length === 0) return;
    try {
      setAplicandoLote(true);
      const r = await adminAccionesEnLote(accionLote, seleccion);
      const verbo = accionLote === "eliminar" ? "eliminados" : "reseteados";
      notify.success(`${r.afectados} ${r.afectados === 1 ? "cartel" : "carteles"} ${verbo}`);
      setAccionLote(null);
      setSeleccion([]);
      // Si se vació la página y no era la primera, retrocedemos: quedarse
      // mostraría una tabla vacía con paginador.
      if (accionLote === "eliminar" && r.afectados >= carteles.length && page > 1) setPage(page - 1);
      else await cargar();
    } catch (e: unknown) {
      notify.error((e as Error)?.message || "Error aplicando la acción.");
    } finally {
      setAplicandoLote(false);
    }
  }

  async function handleBorrar() {
    if (!borrarModal) return;
    try {
      setBorrando(true);
      await adminDeleteCartel(borrarModal.codigo);
      notify.success(`Cartel ${borrarModal.codigo} eliminado`);
      setBorrarModal(null);
      // Si era el último de la página, quedarse ahí mostraría una tabla vacía
      // con paginador: retrocedemos una página y el efecto de `page` recarga.
      if (carteles.length === 1 && page > 1) setPage(page - 1);
      else await cargar();
    } catch (e: unknown) {
      notify.error((e as Error)?.message || "Error eliminando el cartel.");
    } finally {
      setBorrando(false);
    }
  }

  async function handleDescargarSvg(c: Cartel, medida: MedidaCartel = "original") {
    try {
      setDescargando(c.codigo);
      const svg = await adminDownloadCartelSvg(c.codigo, medida);
      const blob = new Blob([svg], { type: "image/svg+xml" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const sufijo = medida === "original" ? "" : `-${medida}cm`;
      a.href = url; a.download = `${c.codigo}${sufijo}.svg`; a.click();
      URL.revokeObjectURL(url);
    } catch (e: unknown) {
      notify.error((e as Error)?.message || "Error generando el cartel.");
    } finally {
      setDescargando(null);
    }
  }

  async function handleDescargarQr(c: Cartel) {
    try {
      setDescargando(c.codigo);
      const blob = await adminDownloadCartelQrPng(c.codigo);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `${c.codigo}-qr.png`; a.click();
      URL.revokeObjectURL(url);
    } catch (e: unknown) {
      notify.error((e as Error)?.message || "Error generando el QR.");
    } finally {
      setDescargando(null);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  if (!me) return null;
  if (me.role !== "SUPERADMIN") return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-100">
      <p>No tenés permisos para ver esto. <Link className="text-indigo-400 underline" href="/dashboard">Volver</Link></p>
    </div>
  );

  // ── Design tokens (idénticos a /admin) ──────────────────────────────────
  const cardCls = isLight
    ? "rounded-2xl border border-slate-200 bg-white shadow-sm"
    : "rounded-2xl border border-slate-800/80 bg-slate-950/50";
  const inputCls = isLight
    ? "w-full rounded-xl bg-white border border-slate-200 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 placeholder:text-slate-400"
    : "w-full rounded-xl bg-slate-900/70 border border-slate-800 px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-indigo-500/70 focus:ring-2 focus:ring-indigo-500/15 placeholder:text-slate-500";
  const labelCls = isLight ? "block text-xs font-medium text-slate-500 mb-1" : "block text-xs font-medium text-slate-400 mb-1";
  const thCls = isLight
    ? "px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500"
    : "px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-400";
  const tdCls = "px-4 py-3.5";
  const rowCls = isLight
    ? "border-b border-slate-100 hover:bg-slate-50/70 transition-colors"
    : "border-b border-slate-800/60 hover:bg-slate-900/40 transition-colors";
  const modalCls = isLight
    ? "relative rounded-2xl p-6 w-full max-w-lg mx-4 border bg-white border-slate-200 shadow-xl max-h-[90vh] overflow-y-auto"
    : "relative rounded-2xl p-6 w-full max-w-lg mx-4 border bg-slate-950 border-slate-800 max-h-[90vh] overflow-y-auto";
  const btnNeutral = isLight
    ? "rounded-xl border px-3 py-2 text-sm font-medium transition-colors border-slate-200 bg-white text-slate-600 hover:bg-slate-50 shadow-sm"
    : "rounded-xl border px-3 py-2 text-sm font-medium transition-colors border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800";

  const preview = previewDestino(editTipo, editValor, editMensaje, editBusiness?.slug);

  return (
    <PageShell>
      <PageHeader
        title="Carteles"
        subtitle={`${total} carteles · QR + NFC`}
        user={{ name: me.name, email: me.email }}
        onLogout={handleLogout}
      />

      <main className="space-y-6">
        {/* Barra superior */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <Link href="/admin" className={btnNeutral}>← Admin</Link>
          <div className="flex items-center gap-2">
            <button onClick={handleExportar} disabled={!filtroLote || exporting} className={`${btnNeutral} disabled:opacity-40`}>
              {exporting ? "Exportando..." : "⬇ Exportar CSV"}
            </button>
            <button onClick={openGenerar} className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-sm font-semibold text-white transition-colors">
              + Generar lote
            </button>
          </div>
        </div>

        {/* Filtros */}
        <div className={cardCls + " p-4"}>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div>
              <label className={labelCls}>Lote</label>
              <select className={inputCls} value={filtroLote} onChange={(e) => { setFiltroLote(e.target.value); setPage(1); }}>
                <option value="">Todos</option>
                {lotes.map((l) => <option key={l.lote} value={l.lote}>{l.lote} ({l.cantidad})</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Estado</label>
              <select className={inputCls} value={filtroEstado} onChange={(e) => { setFiltroEstado(e.target.value as any); setPage(1); }}>
                <option value="">Todos</option>
                <option value="libres">Sin activar</option>
                <option value="activados">Activados</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Tipo</label>
              <select className={inputCls} value={filtroTipo} onChange={(e) => { setFiltroTipo(e.target.value as any); setPage(1); }}>
                <option value="">Todos</option>
                {TIPOS.map((t) => <option key={t.value} value={t.value}>{t.emoji} {t.label}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Buscar (código, negocio, email)</label>
              <input className={inputCls} value={filtroQ} onChange={(e) => setFiltroQ(e.target.value)} onKeyDown={buscarConEnter} placeholder="Ej: DON PEPE" />
            </div>
          </div>
          <label className="mt-3 flex items-center gap-2 text-sm cursor-pointer w-fit">
            <input type="checkbox" checked={soloRevisar} onChange={(e) => { setSoloRevisar(e.target.checked); setPage(1); }} />
            <span className={isLight ? "text-slate-600" : "text-slate-300"}>Solo los que hay que revisar (Google con link pegado)</span>
          </label>
        </div>

        {/* Barra de acciones en lote — sólo aparece con algo seleccionado */}
        {seleccion.length > 0 && (
          <div className={`flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 ${
            isLight ? "border-indigo-200 bg-indigo-50" : "border-indigo-800/40 bg-indigo-950/30"
          }`}>
            <span className={`text-sm font-medium ${isLight ? "text-indigo-700" : "text-indigo-300"}`}>
              {seleccion.length} {seleccion.length === 1 ? "seleccionado" : "seleccionados"}
            </span>
            <button onClick={() => setSeleccion([])} className={`text-xs ${isLight ? "text-slate-500 hover:text-slate-700" : "text-slate-400 hover:text-slate-200"} hover:underline`}>
              Limpiar
            </button>
            <div className="ml-auto flex gap-2">
              <button
                onClick={() => setAccionLote("resetear")}
                className={`rounded-xl border px-3 py-1.5 text-sm font-medium transition-colors ${
                  isLight ? "border-slate-200 bg-white text-slate-600 hover:bg-slate-50" : "border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
                }`}
              >
                ♻️ Resetear
              </button>
              <button
                onClick={() => setAccionLote("eliminar")}
                className="rounded-xl px-3 py-1.5 text-sm font-medium text-white bg-red-600 hover:bg-red-500 transition-colors"
              >
                🗑️ Eliminar
              </button>
            </div>
          </div>
        )}

        {/* Tabla */}
        <div className={cardCls + " overflow-hidden"}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className={isLight ? "border-b border-slate-200" : "border-b border-slate-800"}>
                  <th className={`${thCls} w-10`}>
                    <input
                      type="checkbox"
                      aria-label="Seleccionar todos los de esta página"
                      checked={todosSeleccionados}
                      onChange={toggleTodosPagina}
                      className="cursor-pointer accent-indigo-500"
                    />
                  </th>
                  <th className={thCls}>Código</th>
                  <th className={thCls}>Lote</th>
                  <th className={thCls}>Tipo</th>
                  <th className={thCls}>Negocio</th>
                  <th className={thCls}>Destino</th>
                  <th className={thCls}>Email</th>
                  <th className={thCls}>Escaneos</th>
                  <th className={thCls}>Estado</th>
                  <th className={thCls}></th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={10} className={`${tdCls} text-center ${isLight ? "text-slate-400" : "text-slate-500"}`}>Cargando...</td></tr>
                ) : carteles.length === 0 ? (
                  <tr><td colSpan={10} className={`${tdCls} text-center ${isLight ? "text-slate-400" : "text-slate-500"}`}>No hay carteles con estos filtros.</td></tr>
                ) : carteles.map((c) => (
                  <tr key={c.codigo} className={rowCls}>
                    <td className={tdCls}>
                      <input
                        type="checkbox"
                        aria-label={`Seleccionar ${c.codigo}`}
                        checked={seleccion.includes(c.codigo)}
                        onChange={() => toggleUno(c.codigo)}
                        className="cursor-pointer accent-indigo-500"
                      />
                    </td>
                    <td className={tdCls}>
                      <button
                        className="font-mono text-xs font-bold cursor-pointer hover:underline"
                        title="Copiar código"
                        onClick={() => { navigator.clipboard.writeText(c.codigo); notify.success("Código copiado"); }}
                      >
                        {c.codigo}
                      </button>
                      {c.revisar && <span className="ml-2 rounded-full border border-amber-700/50 bg-amber-950/30 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">revisar</span>}
                    </td>
                    <td className={`${tdCls} text-xs ${isLight ? "text-slate-500" : "text-slate-400"}`}>{c.lote ?? "—"}</td>
                    <td className={tdCls}>
                      {c.tipo && (
                        <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${TIPO_BADGE[c.tipo]}`}>
                          {TIPO_LABEL[c.tipo]}
                        </span>
                      )}
                    </td>
                    <td className={`${tdCls} ${isLight ? "text-slate-700" : "text-slate-200"}`}>{c.negocio ?? "—"}</td>
                    <td className={tdCls}>
                      {c.destino ? (
                        <a href={c.destino} target="_blank" rel="noreferrer" className="text-indigo-400 hover:underline text-xs truncate block max-w-50">
                          {c.destino}
                        </a>
                      ) : <span className={isLight ? "text-slate-300" : "text-slate-600"}>—</span>}
                    </td>
                    <td className={`${tdCls} text-xs ${isLight ? "text-slate-500" : "text-slate-400"}`}>{c.email ?? "—"}</td>
                    <td className={`${tdCls} text-xs font-semibold ${isLight ? "text-slate-700" : "text-slate-200"}`}>{c.escaneos}</td>
                    <td className={tdCls}>
                      <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-semibold ${
                        c.activado ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-400" : "border-slate-500/30 bg-slate-500/15 text-slate-400"
                      }`}>
                        {c.activado ? "Activado" : "Sin activar"}
                      </span>
                    </td>
                    <td className={`${tdCls} text-right`}>
                      <button
                        onClick={(e) => {
                          const r = e.currentTarget.getBoundingClientRect();
                          setRowMenu(
                            rowMenu?.codigo === c.codigo
                              ? null
                              : { codigo: c.codigo, top: r.bottom + 6, right: window.innerWidth - r.right }
                          );
                        }}
                        className={`rounded-lg border h-8 w-8 inline-flex items-center justify-center text-base font-bold transition-colors ${
                          isLight
                            ? "border-slate-300 bg-slate-50 text-slate-600 hover:bg-slate-100"
                            : "border-slate-700/50 bg-slate-900/40 text-slate-300 hover:bg-slate-800/60"
                        }`}
                        title="Acciones"
                      >
                        ⋮
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className={`flex items-center justify-between px-4 py-3 border-t text-sm ${isLight ? "border-slate-200" : "border-slate-800"}`}>
              <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} className={`${btnNeutral} disabled:opacity-40`}>← Anterior</button>
              <span className={isLight ? "text-slate-500" : "text-slate-400"}>Página {page} de {totalPages}</span>
              <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className={`${btnNeutral} disabled:opacity-40`}>Siguiente →</button>
            </div>
          )}
        </div>
      </main>

      {/* Menú de acciones flotante por fila (fixed: no lo recorta el scroll horizontal de la tabla) */}
      {rowMenu && (() => {
        const c = carteles.find((x) => x.codigo === rowMenu.codigo);
        if (!c) return null;
        const itemCls = `block w-full text-left px-3.5 py-2 text-sm transition-colors disabled:opacity-40 ${
          isLight ? "text-slate-700 hover:bg-slate-100" : "text-slate-200 hover:bg-slate-800"
        }`;
        const closeAnd = (fn: () => void) => () => { setRowMenu(null); fn(); };

        return (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setRowMenu(null)} />
            <div
              className={`fixed z-50 w-60 rounded-xl border shadow-2xl py-1.5 overflow-hidden ${
                isLight ? "bg-white border-slate-200" : "bg-slate-900 border-slate-700"
              }`}
              style={{ top: rowMenu.top, right: rowMenu.right }}
            >
              <button onClick={closeAnd(() => openEditar(c))} className={itemCls}>
                ✏️ Editar
              </button>
              <button onClick={closeAnd(() => handleCopiarLink(c))} className={itemCls}>
                🔗 Copiar link para pegar
              </button>
              <div className={`px-3.5 pt-2 pb-1 text-[11px] uppercase tracking-wide ${isLight ? "text-slate-400" : "text-slate-500"}`}>
                🖼️ Descargar cartel (SVG, imprenta)
              </div>
              {MEDIDAS_CARTEL.map((m) => (
                <button
                  key={m.valor}
                  onClick={closeAnd(() => handleDescargarSvg(c, m.valor))}
                  disabled={descargando === c.codigo}
                  className={itemCls}
                >
                  <span className="pl-3">{m.label}</span>
                </button>
              ))}
              <button onClick={closeAnd(() => handleDescargarQr(c))} disabled={descargando === c.codigo} className={itemCls}>
                ⬇ Descargar solo el QR (PNG)
              </button>
              <div className={`my-1 border-t ${isLight ? "border-slate-100" : "border-slate-800"}`} />
              <button onClick={closeAnd(() => handleRegenerarPin(c))} disabled={regenerandoPin === c.codigo} className={itemCls}>
                🔑 Regenerar PIN
              </button>
              <button
                onClick={closeAnd(() => setResetModal(c))}
                className={itemCls}
              >
                ♻️ Resetear (dejar sin activar)
              </button>
              <button
                onClick={closeAnd(() => setBorrarModal(c))}
                className={`block w-full text-left px-3.5 py-2 text-sm transition-colors ${
                  isLight ? "text-red-600 hover:bg-red-50" : "text-red-400 hover:bg-red-950/40"
                }`}
              >
                🗑️ Eliminar cartel
              </button>
            </div>
          </>
        );
      })()}

      {/* Modal: confirmar reset individual */}
      {resetModal && (
        <div className="anim-modal fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
          <div className={modalCls}>
            <h3 className={`text-base font-semibold ${isLight ? "text-slate-800" : "text-slate-100"}`}>
              Resetear cartel {resetModal.codigo}
            </h3>
            <p className={`text-sm mt-1.5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
              Lote {resetModal.lote ?? "—"}
              {resetModal.negocio ? ` · ${resetModal.negocio}` : ""}
            </p>

            <p className={`text-sm mt-4 ${isLight ? "text-slate-600" : "text-slate-300"}`}>
              Vuelve al estado de recién salido del lote: se borran destino, negocio, email y PIN,
              y los escaneos vuelven a cero. El código sigue existiendo, así que el mismo acrílico
              se puede volver a activar.
            </p>

            {(resetModal.activado || resetModal.escaneos > 0) && (
              <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-sm text-amber-500">
                ⚠️ Se pierden {resetModal.escaneos} {resetModal.escaneos === 1 ? "escaneo" : "escaneos"}
                {resetModal.activado ? " y el comercio deja de poder entrar con su PIN" : ""}.
              </div>
            )}

            <div className="flex justify-end gap-2 mt-6">
              <button onClick={() => setResetModal(null)} disabled={reseteando} className={btnNeutral}>
                Cancelar
              </button>
              <button
                onClick={handleResetear}
                disabled={reseteando}
                className="rounded-xl px-3 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 transition-colors shadow-sm"
              >
                {reseteando ? "Reseteando…" : "Resetear"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: confirmar acción en lote */}
      {accionLote && (
        <div className="anim-modal fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
          <div className={modalCls}>
            <h3 className={`text-base font-semibold ${isLight ? "text-slate-800" : "text-slate-100"}`}>
              {accionLote === "eliminar" ? "Eliminar" : "Resetear"} {seleccion.length}{" "}
              {seleccion.length === 1 ? "cartel" : "carteles"}
            </h3>

            <p className={`text-sm mt-3 ${isLight ? "text-slate-600" : "text-slate-300"}`}>
              {accionLote === "eliminar"
                ? "Se borran de la base para siempre. Los códigos quedan libres para volver a generarse."
                : "Vuelven al estado de recién salidos del lote: se borran destino, negocio, email y PIN, y los escaneos vuelven a cero. Los códigos siguen existiendo."}
            </p>

            {/* Nombrar los códigos evita el clásico "creí que tenía otra cosa
                seleccionada" justo antes de una acción que no se deshace. */}
            <div className={`mt-4 max-h-32 overflow-y-auto rounded-xl border px-3 py-2 font-mono text-xs ${
              isLight ? "border-slate-200 bg-slate-50 text-slate-600" : "border-slate-800 bg-slate-900/60 text-slate-400"
            }`}>
              {seleccion.join(", ")}
            </div>

            {/* Entre lo seleccionado puede haber carteles que ya estan en la calle. */}
            {(() => {
              const enUso = carteles.filter((c) => seleccion.includes(c.codigo) && (c.activado || c.escaneos > 0));
              if (enUso.length === 0) return null;
              return (
                <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-sm text-amber-500">
                  ⚠️ {enUso.length} de los seleccionados {enUso.length === 1 ? "está activado o tuvo escaneos" : "están activados o tuvieron escaneos"}:
                  {accionLote === "eliminar"
                    ? " si los borrás, esos QR y NFC dejan de llevar al destino."
                    : " el comercio deja de poder entrar con su PIN."}
                </div>
              );
            })()}

            <div className="flex justify-end gap-2 mt-6">
              <button onClick={() => setAccionLote(null)} disabled={aplicandoLote} className={btnNeutral}>
                Cancelar
              </button>
              <button
                onClick={handleAccionLote}
                disabled={aplicandoLote}
                className={`rounded-xl px-3 py-2 text-sm font-medium text-white disabled:opacity-50 transition-colors shadow-sm ${
                  accionLote === "eliminar" ? "bg-red-600 hover:bg-red-500" : "bg-indigo-600 hover:bg-indigo-500"
                }`}
              >
                {aplicandoLote
                  ? "Aplicando…"
                  : accionLote === "eliminar"
                    ? `Eliminar ${seleccion.length}`
                    : `Resetear ${seleccion.length}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: confirmar borrado */}
      {borrarModal && (
        <div className="anim-modal fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
          <div className={modalCls}>
            <h3 className={`text-base font-semibold ${isLight ? "text-slate-800" : "text-slate-100"}`}>
              Eliminar cartel {borrarModal.codigo}
            </h3>
            <p className={`text-sm mt-1.5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
              Lote {borrarModal.lote ?? "—"}
              {borrarModal.negocio ? ` · ${borrarModal.negocio}` : ""}
              {` · ${borrarModal.escaneos} ${borrarModal.escaneos === 1 ? "escaneo" : "escaneos"}`}
            </p>

            {/* El acrilico y el chip NFC ya estan impresos con este codigo: si
                el cartel esta en la calle, borrarlo lo deja apuntando a la nada. */}
            {(borrarModal.activado || borrarModal.escaneos > 0) && (
              <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-sm text-amber-500">
                ⚠️ Este cartel {borrarModal.activado ? "está activado" : "ya tuvo escaneos"}: puede estar impreso y en uso.
                Si lo borrás, el QR y el NFC dejan de llevar al destino.
              </div>
            )}

            <p className={`text-sm mt-4 ${isLight ? "text-slate-600" : "text-slate-300"}`}>
              Se borra de la base para siempre. El código queda libre para volver a generarse.
            </p>

            <div className="flex justify-end gap-2 mt-6">
              <button onClick={() => setBorrarModal(null)} disabled={borrando} className={btnNeutral}>
                Cancelar
              </button>
              <button
                onClick={handleBorrar}
                disabled={borrando}
                className="rounded-xl px-3 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-500 disabled:opacity-50 transition-colors shadow-sm"
              >
                {borrando ? "Eliminando…" : "Eliminar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: generar lote */}
      {genOpen && (
        <div className="anim-modal fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
          <div className={modalCls}>
            <div className="flex items-start justify-between mb-5">
              <h3 className={`text-base font-semibold ${isLight ? "text-slate-800" : "text-slate-100"}`}>Generar lote</h3>
              <button onClick={() => setGenOpen(false)} className={`rounded-lg p-1.5 transition-colors ${isLight ? "hover:bg-slate-100 text-slate-400" : "hover:bg-slate-800 text-slate-500"}`}>✕</button>
            </div>

            {genResultado ? (
              <>
                <p className={`text-sm mb-3 ${isLight ? "text-slate-600" : "text-slate-300"}`}>
                  {genResultado.length} códigos generados en el lote <strong>{genLote}</strong>:
                </p>
                <div className={`rounded-xl border p-3 mb-4 max-h-60 overflow-y-auto font-mono text-xs ${isLight ? "border-slate-200 bg-slate-50" : "border-slate-800 bg-slate-900/50"}`}>
                  {genResultado.join(", ")}
                </div>
                <div className="flex justify-end gap-2">
                  <button onClick={copiarCodigos} className={btnNeutral}>Copiar códigos</button>
                  <button onClick={() => setGenOpen(false)} className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-5 py-2 text-sm font-semibold text-white transition-colors">Listo</button>
                </div>
              </>
            ) : (
              <>
                <div className="space-y-4">
                  <div>
                    <label className={labelCls}>Cantidad (1-500)</label>
                    <input type="number" min={1} max={500} className={inputCls} value={genCantidad} onChange={(e) => setGenCantidad(e.target.value)} />
                  </div>
                  <div>
                    <label className={labelCls}>Nombre del lote</label>
                    <input className={inputCls} placeholder="Ej: LOTE-2026-09" value={genLote} onChange={(e) => setGenLote(e.target.value)} />
                  </div>
                  <div>
                    <label className={labelCls}>Tipo (fijo para todo el lote)</label>
                    <select className={inputCls} value={genTipo} onChange={(e) => setGenTipo(e.target.value as CartelTipo)}>
                      {TIPOS.map((t) => <option key={t.value} value={t.value}>{t.emoji} {t.label}</option>)}
                    </select>
                    <p className={`text-xs mt-1.5 ${isLight ? "text-slate-400" : "text-slate-500"}`}>
                      El acrílico se imprime con esta marca — no se puede cambiar de tipo después sin reimprimir.
                    </p>
                  </div>
                </div>
                <div className="mt-5 flex justify-end gap-2">
                  <button onClick={() => setGenOpen(false)} className={btnNeutral}>Cancelar</button>
                  <button onClick={handleGenerar} disabled={generating} className="rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-5 py-2 text-sm font-semibold text-white transition-colors">
                    {generating ? "Generando..." : "Generar"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Modal: editar cartel */}
      {editModal && (
        <div className="anim-modal fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
          <div className={modalCls}>
            <div className="flex items-start justify-between mb-5">
              <div>
                <h3 className={`text-base font-semibold ${isLight ? "text-slate-800" : "text-slate-100"}`}>Cartel {editModal.codigo}</h3>
                <p className={`text-sm mt-0.5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>Lote {editModal.lote ?? "—"}</p>
              </div>
              <button onClick={() => setEditModal(null)} className={`rounded-lg p-1.5 transition-colors ${isLight ? "hover:bg-slate-100 text-slate-400" : "hover:bg-slate-800 text-slate-500"}`}>✕</button>
            </div>

            {formError && (
              <div className="mb-4 rounded-xl border border-red-800/40 bg-red-950/30 px-3 py-2.5 text-sm text-red-400">{formError}</div>
            )}

            <div className="space-y-4">
              <div>
                <label className={labelCls}>Tipo</label>
                <select className={inputCls} value={editTipo} onChange={(e) => setEditTipo(e.target.value as CartelTipo)}>
                  {TIPOS.map((t) => <option key={t.value} value={t.value}>{t.emoji} {t.label}</option>)}
                </select>
              </div>

              {editTipo === "MENU" ? (
                <div>
                  <label className={labelCls}>Negocio de Nuvio</label>
                  {editBusiness ? (
                    <div className={`flex items-center justify-between rounded-xl border px-3 py-2.5 ${isLight ? "border-slate-200 bg-slate-50" : "border-slate-800 bg-slate-900/50"}`}>
                      <span className="text-sm">{editBusiness.name} <span className="opacity-50">/{editBusiness.slug}</span></span>
                      <button onClick={() => setEditBusiness(null)} className="text-xs text-red-400 hover:underline">Quitar</button>
                    </div>
                  ) : (
                    <>
                      <input className={inputCls} placeholder="Buscar por nombre o slug..." value={busquedaNegocio} onChange={(e) => setBusquedaNegocio(e.target.value)} />
                      {negociosEncontrados.length > 0 && (
                        <div className={`mt-1 rounded-xl border overflow-hidden ${isLight ? "border-slate-200" : "border-slate-800"}`}>
                          {negociosEncontrados.map((n) => (
                            <button
                              key={n.id}
                              onClick={() => { setEditBusiness(n); setBusquedaNegocio(""); setNegociosEncontrados([]); }}
                              className={`block w-full text-left px-3 py-2 text-sm ${isLight ? "hover:bg-slate-50" : "hover:bg-slate-800"}`}
                            >
                              {n.name} <span className="opacity-50">/{n.slug}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              ) : (
                <div>
                  <label className={labelCls}>{CAMPO_POR_TIPO[editTipo].label}</label>
                  <input className={inputCls} placeholder={CAMPO_POR_TIPO[editTipo].placeholder} value={editValor} onChange={(e) => setEditValor(e.target.value)} />
                </div>
              )}

              {editTipo === "WHATSAPP" && (
                <div>
                  <label className={labelCls}>Mensaje precargado (opcional)</label>
                  <input className={inputCls} placeholder="Hola! Quiero hacer un pedido" value={editMensaje} onChange={(e) => setEditMensaje(e.target.value)} />
                </div>
              )}

              <div>
                <label className={labelCls}>Nombre del negocio</label>
                <input className={inputCls} placeholder="Ej: Kiosco Don Pepe" value={editNegocio} onChange={(e) => setEditNegocio(e.target.value)} />
              </div>

              {preview && (
                <div className={`rounded-xl border px-3 py-2.5 text-xs font-mono break-all ${isLight ? "border-slate-200 bg-slate-50 text-slate-500" : "border-slate-800 bg-slate-900/50 text-slate-400"}`}>
                  {preview}
                </div>
              )}

              <label className="flex items-center gap-2 text-sm cursor-pointer w-fit">
                <input type="checkbox" checked={editActivado} onChange={(e) => setEditActivado(e.target.checked)} />
                <span className={isLight ? "text-slate-600" : "text-slate-300"}>Marcar como activado</span>
              </label>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setEditModal(null)} className={btnNeutral}>Cancelar</button>
              <button onClick={handleGuardarEdicion} disabled={saving} className="rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-5 py-2 text-sm font-semibold text-white transition-colors">
                {saving ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}
