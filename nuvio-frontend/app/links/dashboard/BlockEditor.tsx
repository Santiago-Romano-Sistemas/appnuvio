"use client";

import { useEffect, useState } from "react";
import type { LinkBlock, LinkBlockType, LinksPlan } from "@/lib/linksApi";

const BLOCK_TYPE_LABEL: Record<LinkBlockType, { label: string; icon: string; placeholder: string; hint: string }> = {
  LINK:      { label: "Link", icon: "🔗", placeholder: "https://tusitio.com", hint: "Cualquier URL externa." },
  YOUTUBE:   { label: "YouTube", icon: "🎬", placeholder: "https://youtu.be/XYZ", hint: "URL de un video o short." },
  INSTAGRAM: { label: "Instagram", icon: "📸", placeholder: "https://instagram.com/usuario", hint: "Perfil o post." },
  SPOTIFY:   { label: "Spotify", icon: "🎵", placeholder: "https://open.spotify.com/track/...", hint: "Track, álbum o playlist." },
};

export function BlockEditor({
  initial,
  onClose,
  onSave,
  saving,
  plan,
}: {
  initial?: Partial<LinkBlock> | null;
  onClose: () => void;
  onSave: (data: { type: LinkBlockType; title: string; url?: string | null; icon?: string | null; isActive?: boolean; config?: any }) => void;
  saving: boolean;
  plan?: LinksPlan;
}) {
  const [type, setType] = useState<LinkBlockType>((initial?.type as LinkBlockType) || "LINK");
  const [title, setTitle] = useState(initial?.title || "");
  const [url, setUrl] = useState(initial?.url || "");
  const [icon, setIcon] = useState(initial?.icon || "");
  const [isActive, setIsActive] = useState(initial?.isActive ?? true);
  const [featured, setFeatured] = useState(!!(initial?.config?.featured));

  const canFeature = plan === "PRO" || plan === "BUSINESS";

  useEffect(() => {
    function onEsc(e: KeyboardEvent) { if (e.key === "Escape") onClose(); }
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [onClose]);

  const meta = BLOCK_TYPE_LABEL[type];
  const isEdit = !!initial?.id;

  function handleSubmit() {
    if (!title.trim()) return;
    const config = { ...(initial?.config || {}), featured: canFeature ? featured : false };
    onSave({ type, title: title.trim(), url: url.trim() || null, icon: icon.trim() || null, isActive, config });
  }

  return (
    <div
      className="anim-modal fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 pt-6 pb-4 border-b border-slate-800">
          <h2 className="text-base font-bold text-white">{isEdit ? "Editar bloque" : "Nuevo bloque"}</h2>
        </div>

        <div className="px-6 py-5 space-y-4">
          {/* Tipo */}
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Tipo</label>
            <div className="grid grid-cols-4 gap-2">
              {(Object.keys(BLOCK_TYPE_LABEL) as LinkBlockType[]).map((t) => (
                <button
                  key={t}
                  onClick={() => setType(t)}
                  className={`rounded-xl border px-2 py-3 text-center text-xs transition ${
                    type === t
                      ? "border-violet-500 bg-violet-950/50 text-white"
                      : "border-slate-700 bg-slate-800 text-slate-300 hover:border-slate-600"
                  }`}
                >
                  <div className="text-xl mb-1">{BLOCK_TYPE_LABEL[t].icon}</div>
                  <div className="font-medium">{BLOCK_TYPE_LABEL[t].label}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Título</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej: Mi canal de YouTube"
              maxLength={200}
              className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2.5 text-sm text-white outline-none focus:border-violet-500 transition"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5">
              URL {type !== "LINK" && <span className="text-slate-600">(según tipo)</span>}
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder={meta.placeholder}
              className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2.5 text-sm text-white font-mono outline-none focus:border-violet-500 transition"
            />
            <p className="mt-1 text-[11px] text-slate-500">{meta.hint}</p>
          </div>

          {type === "LINK" && (
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Ícono <span className="text-slate-600">(emoji, opcional)</span></label>
              <input
                type="text"
                value={icon}
                onChange={(e) => setIcon(e.target.value)}
                placeholder="🔥"
                maxLength={8}
                className="w-24 rounded-xl bg-slate-800 border border-slate-700 px-3 py-2.5 text-sm text-white outline-none focus:border-violet-500 transition"
              />
            </div>
          )}

          {/* Destacar — solo PRO / BUSINESS */}
          <div className={`rounded-xl border px-4 py-3 ${canFeature ? "border-amber-500/30 bg-amber-950/20" : "border-slate-800 bg-slate-900/40"}`}>
            <label className={`flex items-center gap-3 ${canFeature ? "cursor-pointer" : "cursor-not-allowed opacity-50"}`}>
              <input
                type="checkbox"
                checked={featured}
                disabled={!canFeature}
                onChange={(e) => setFeatured(e.target.checked)}
                className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-amber-400 focus:ring-amber-400"
              />
              <div className="flex-1">
                <div className="flex items-center gap-1.5 text-sm font-medium text-slate-200">
                  <span className="text-amber-400">★</span>
                  Destacar este link
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {canFeature
                    ? "Aparece con borde animado y resaltado en tu página"
                    : "Disponible en plan PRO o BUSINESS"}
                </p>
              </div>
              {!canFeature && (
                <span className="text-[10px] font-bold rounded-full bg-amber-500/20 text-amber-400 px-2 py-0.5 uppercase tracking-wider">PRO</span>
              )}
            </label>
          </div>

          {isEdit && (
            <label className="flex items-center gap-2.5 text-sm text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-violet-500 focus:ring-violet-500"
              />
              <span>Visible en la página pública</span>
            </label>
          )}
        </div>

        <div className="px-6 pb-6 flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-4 py-2.5 text-sm font-medium text-slate-300 transition"
          >
            Cancelar
          </button>
          <button
            onClick={handleSubmit}
            disabled={saving || !title.trim()}
            className="flex-1 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 px-4 py-2.5 text-sm font-semibold text-white transition"
          >
            {saving ? "Guardando…" : isEdit ? "Guardar" : "Crear bloque"}
          </button>
        </div>
      </div>
    </div>
  );
}
