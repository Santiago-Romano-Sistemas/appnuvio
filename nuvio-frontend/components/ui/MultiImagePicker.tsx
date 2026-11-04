"use client";

import { useRef, useState } from "react";
import { notify } from "@/lib/notify";
import { resolveMediaUrl } from "@/lib/media";
import { useTranslation } from "@/context/LanguageContext";
import { MAX_SIZE_MB, prepareAndUploadImage } from "@/components/ui/ImagePicker";

const MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;
const PARALLEL_UPLOADS = 3;

type Pending = { id: string; preview: string; name: string };

/**
 * Fotos de un producto: se pueden elegir o arrastrar varias juntas. La primera
 * es la portada (la que se ve en la lista del menú); el resto arma la galería.
 */
export function MultiImagePicker({
  label,
  value,
  onChange,
  max = 10,
  hint,
}: {
  label?: string;
  value: string[];
  onChange: (next: string[]) => void;
  max?: number;
  hint?: string;
}) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [pending, setPending] = useState<Pending[]>([]);
  const [dragOver, setDragOver] = useState(false);
  // Se lee el valor más nuevo al terminar cada subida (pueden ser varias a la vez).
  const valueRef = useRef(value);
  valueRef.current = value;

  const room = Math.max(0, max - value.length - pending.length);
  const uploading = pending.length > 0;

  async function handleFiles(list: FileList | File[]) {
    const files = Array.from(list).filter((f) => f.type.startsWith("image/"));
    if (files.length === 0) return;

    const tooBig = files.filter((f) => f.size > MAX_SIZE_BYTES);
    tooBig.forEach((f) =>
      notify.error(t("image_picker.size_error", { mb: (f.size / 1024 / 1024).toFixed(1), max: MAX_SIZE_MB }))
    );
    let accepted = files.filter((f) => f.size <= MAX_SIZE_BYTES);
    if (accepted.length > room) {
      notify.info(t("multi_image.max_reached", { max }));
      accepted = accepted.slice(0, room);
    }
    if (accepted.length === 0) return;

    const jobs: (Pending & { file: File })[] = accepted.map((file, i) => ({
      id: `${Date.now()}-${i}-${file.name}`,
      preview: URL.createObjectURL(file),
      name: file.name,
      file,
    }));
    setPending((prev) => [...prev, ...jobs.map((j) => ({ id: j.id, preview: j.preview, name: j.name }))]);

    // Se suben de a tres; cada una aparece en la grilla apenas termina.
    const results: (string | null)[] = new Array(jobs.length).fill(null);
    let cursor = 0;
    let failed = 0;
    async function worker() {
      while (cursor < jobs.length) {
        const idx = cursor++;
        const job = jobs[idx];
        try {
          const url = await prepareAndUploadImage(job.file, t("image_picker.read_error"));
          results[idx] = url;
          onChange([...valueRef.current, url]);
          valueRef.current = [...valueRef.current, url];
        } catch {
          failed++;
        } finally {
          URL.revokeObjectURL(job.preview);
          setPending((prev) => prev.filter((p) => p.id !== job.id));
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(PARALLEL_UPLOADS, jobs.length) }, worker));

    const ok = results.filter(Boolean).length;
    if (ok > 0) notify.success(ok === 1 ? t("media.image_uploaded") : t("multi_image.uploaded_n", { count: ok }));
    if (failed > 0) notify.error(t("multi_image.failed_n", { count: failed }));
    if (inputRef.current) inputRef.current.value = "";
  }

  function remove(i: number) {
    onChange(value.filter((_, idx) => idx !== i));
  }

  function makeCover(i: number) {
    if (i === 0) return;
    const next = [...value];
    const [img] = next.splice(i, 1);
    onChange([img, ...next]);
  }

  function move(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (j < 0 || j >= value.length) return;
    const next = [...value];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  }

  return (
    <div className="space-y-2">
      {label ? (
        <div className="flex items-center justify-between gap-2">
          <label className="block text-sm text-slate-300">{label}</label>
          <span className="text-xs text-slate-500 tabular-nums">{value.length}/{max}</span>
        </div>
      ) : null}

      <div
        onDragOver={(e) => { e.preventDefault(); if (room > 0) setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (room > 0 && e.dataTransfer.files?.length) handleFiles(e.dataTransfer.files);
        }}
        className={`rounded-xl border-2 border-dashed p-2 sm:p-3 transition-colors ${
          dragOver ? "border-indigo-500 bg-indigo-500/10" : "border-slate-700 bg-slate-900/40"
        }`}
      >
        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-2">
          {value.map((url, i) => (
            <div
              key={url}
              className="group relative aspect-square overflow-hidden rounded-lg border border-slate-700 bg-slate-800 animate-pop"
            >
              <img src={resolveMediaUrl(url) ?? ""} alt="" className="h-full w-full object-cover" />
              {i === 0 && (
                <span
                  title={t("multi_image.cover")}
                  aria-label={t("multi_image.cover")}
                  className="absolute left-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-xs text-white shadow"
                >
                  ★
                </span>
              )}
              <button
                type="button"
                onClick={() => remove(i)}
                aria-label={t("image_picker.remove")}
                className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white transition hover:bg-red-600 active:scale-90"
              >
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
              {value.length > 1 && (
                // En touch no hay hover: los controles quedan siempre visibles en pantallas chicas.
                <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-linear-to-t from-black/70 to-transparent p-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={() => move(i, -1)}
                    disabled={i === 0}
                    aria-label={t("multi_image.move_left")}
                    className="flex h-6 w-6 items-center justify-center rounded-md bg-white/20 text-white disabled:opacity-30 hover:bg-white/35"
                  >‹</button>
                  {i !== 0 && (
                    <button
                      type="button"
                      onClick={() => makeCover(i)}
                      title={t("multi_image.make_cover")}
                      aria-label={t("multi_image.make_cover")}
                      className="flex h-6 w-6 items-center justify-center rounded-md bg-white/20 text-xs text-white hover:bg-indigo-600"
                    >
                      ★
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => move(i, 1)}
                    disabled={i === value.length - 1}
                    aria-label={t("multi_image.move_right")}
                    className="flex h-6 w-6 items-center justify-center rounded-md bg-white/20 text-white disabled:opacity-30 hover:bg-white/35"
                  >›</button>
                </div>
              )}
            </div>
          ))}

          {pending.map((p) => (
            <div key={p.id} className="relative aspect-square overflow-hidden rounded-lg border border-slate-700 animate-pop">
              <img src={p.preview} alt="" className="h-full w-full object-cover opacity-40 blur-[1px]" />
              <div className="absolute inset-0 flex items-center justify-center">
                <svg className="h-6 w-6 animate-spin text-white drop-shadow" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              </div>
            </div>
          ))}

          {room > 0 && (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-800/60 text-slate-400 transition hover:border-indigo-500 hover:text-indigo-400 active:scale-95"
            >
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
              <span className="px-1 text-center text-[11px] font-semibold leading-tight">
                {value.length === 0 ? t("multi_image.add_photos") : t("multi_image.add_more")}
              </span>
            </button>
          )}
        </div>

        {value.length === 0 && pending.length === 0 && (
          <p className="mt-2 text-center text-xs text-slate-500">{t("multi_image.drop_hint")}</p>
        )}
      </div>

      <p className="text-xs text-slate-500">
        {uploading ? t("image_picker.uploading") : hint ?? t("multi_image.hint", { max: MAX_SIZE_MB })}
      </p>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) handleFiles(e.target.files);
        }}
      />
    </div>
  );
}
