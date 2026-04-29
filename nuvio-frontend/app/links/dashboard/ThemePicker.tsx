"use client";

import type { LinkPageTheme } from "@/lib/linksApi";
import { PALETTES } from "@/components/links/LinkPagePreview";

const PALETTE_OPTIONS: Array<{ key: keyof typeof PALETTES; label: string; preview: string }> = [
  { key: "night",  label: "Noche",   preview: "from-slate-900 to-slate-950" },
  { key: "ocean",  label: "Océano",  preview: "from-cyan-800 to-cyan-950" },
  { key: "rose",   label: "Rosa",    preview: "from-rose-700 to-rose-950" },
  { key: "sunset", label: "Atardecer", preview: "from-orange-600 to-orange-900" },
  { key: "mint",   label: "Menta",   preview: "from-emerald-700 to-emerald-950" },
  { key: "paper",  label: "Papel",   preview: "from-stone-100 to-stone-200" },
];

const SHAPE_OPTIONS: Array<{ key: "pill" | "rounded" | "square"; label: string; preview: string }> = [
  { key: "pill",    label: "Píldora",  preview: "rounded-full" },
  { key: "rounded", label: "Redondo",  preview: "rounded-2xl" },
  { key: "square",  label: "Cuadrado", preview: "rounded-md" },
];

export function ThemePicker({
  theme,
  onChange,
}: {
  theme: LinkPageTheme | null;
  onChange: (next: LinkPageTheme) => void;
}) {
  const currentPalette = theme?.palette || "night";
  const currentShape = theme?.buttonShape || "rounded";

  return (
    <div className="space-y-5">
      <div>
        <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Paleta</label>
        <div className="grid grid-cols-3 gap-2">
          {PALETTE_OPTIONS.map(({ key, label, preview }) => (
            <button
              key={key}
              onClick={() => onChange({ ...(theme || {}), palette: key })}
              className={`rounded-xl border transition overflow-hidden ${
                currentPalette === key
                  ? "border-violet-500 ring-2 ring-violet-500/30"
                  : "border-slate-700 hover:border-slate-500"
              }`}
            >
              <div className={`h-12 bg-linear-to-br ${preview}`} />
              <div className="px-2 py-1.5 text-xs font-medium text-slate-200">{label}</div>
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Forma de botones</label>
        <div className="grid grid-cols-3 gap-2">
          {SHAPE_OPTIONS.map(({ key, label, preview }) => (
            <button
              key={key}
              onClick={() => onChange({ ...(theme || {}), buttonShape: key })}
              className={`rounded-xl border px-3 py-3 transition ${
                currentShape === key
                  ? "border-violet-500 bg-violet-950/30"
                  : "border-slate-700 bg-slate-800 hover:border-slate-500"
              }`}
            >
              <div className={`h-6 bg-slate-600 ${preview} mb-2`} />
              <div className="text-xs font-medium text-slate-200">{label}</div>
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Color de acento</label>
        <div className="flex items-center gap-2">
          <input
            type="color"
            value={theme?.accent || "#8b5cf6"}
            onChange={(e) => onChange({ ...(theme || {}), accent: e.target.value })}
            className="h-9 w-16 rounded-lg bg-slate-800 border border-slate-700 cursor-pointer"
          />
          <input
            type="text"
            value={theme?.accent || "#8b5cf6"}
            onChange={(e) => onChange({ ...(theme || {}), accent: e.target.value })}
            placeholder="#8b5cf6"
            className="flex-1 rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white font-mono outline-none focus:border-violet-500"
          />
        </div>
      </div>
    </div>
  );
}
