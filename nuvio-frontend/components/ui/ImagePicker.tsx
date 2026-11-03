"use client";

import { useRef, useState, useMemo } from "react";
import { notify } from "@/lib/notify";
import { uploadImage } from "@/lib/upload";
import { resolveMediaUrl } from "@/lib/media";
import { useTranslation } from "@/context/LanguageContext";

export const MAX_SIZE_MB = 6;
const MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;
const TARGET_MAX_PX = 1200; // max width or height after resize
const JPEG_QUALITY = 0.82;

export async function compressImage(file: File, readErrorMsg: string): Promise<File> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;

      // Only resize if exceeds target
      if (width > TARGET_MAX_PX || height > TARGET_MAX_PX) {
        const ratio = Math.min(TARGET_MAX_PX / width, TARGET_MAX_PX / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(file);
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          if (!blob) return resolve(file);
          resolve(new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), { type: "image/jpeg" }));
        },
        "image/jpeg",
        JPEG_QUALITY
      );
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(readErrorMsg)); };
    img.src = url;
  });
}

/**
 * Optimiza (si hace falta) y sube una imagen. Devuelve la URL pública.
 * Los GIF van tal cual: el canvas los aplasta a un JPEG estático.
 */
export async function prepareAndUploadImage(file: File, readErrorMsg: string): Promise<string> {
  let fileToUpload = file;
  if (file.type !== "image/gif" && file.size > 300 * 1024) {
    fileToUpload = await compressImage(file, readErrorMsg);
  }
  return uploadImage(fileToUpload);
}

export function ImagePicker({
  label,
  value,
  onChange,
  hint,
}: {
  label?: string;
  value: string;
  onChange: (next: string) => void;
  hint?: string;
}) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<"idle" | "compressing" | "uploading">("idle");

  const previewSrc = useMemo(() => resolveMediaUrl(value) ?? "", [value]);

  async function onPickFile(file: File) {
    if (file.size > MAX_SIZE_BYTES) {
      const mb = (file.size / 1024 / 1024).toFixed(1);
      notify.error(t("image_picker.size_error", { mb, max: MAX_SIZE_MB }));
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    try {
      setLoading(true);

      let fileToUpload = file;
      // Un GIF no se comprime: el canvas lo aplasta a un JPEG estático y la
      // animación se pierde en silencio. Va tal cual (el bucket acepta hasta 6 MB).
      const esGif = file.type === "image/gif";
      // Compress if >300KB or dimensions might be large
      if (!esGif && file.size > 300 * 1024) {
        setProgress("compressing");
        fileToUpload = await compressImage(file, t("image_picker.read_error"));
      }

      setProgress("uploading");
      const url = await uploadImage(fileToUpload);
      onChange(url);
      notify.success(t("media.image_uploaded"));
    } catch (e: any) {
      notify.error(e?.message || t("media.image_upload_error"));
    } finally {
      setLoading(false);
      setProgress("idle");
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const progressLabel =
    progress === "compressing" ? t("image_picker.optimizing") :
    progress === "uploading" ? t("image_picker.uploading") :
    t("media.upload_image_btn");

  return (
    <div className="space-y-2">
      {label ? <label className="block text-sm text-slate-300">{label}</label> : null}

      <div className="flex items-center gap-3">
        {previewSrc ? (
          <img
            src={previewSrc}
            alt={t("image_picker.alt")}
            className="h-14 w-14 rounded-lg object-cover border border-slate-800"
          />
        ) : (
          <div className="h-14 w-14 rounded-lg border border-slate-800 bg-slate-900/40" />
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={loading}
            className="rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-3 py-2 text-sm font-medium text-white transition-colors"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                {progressLabel}
              </span>
            ) : t("media.upload_image_btn")}
          </button>

          <button
            type="button"
            onClick={() => onChange("")}
            disabled={loading || !value}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 hover:bg-slate-800 disabled:opacity-60"
          >
            {t("image_picker.remove")}
          </button>
        </div>
      </div>

      <p className="text-xs text-slate-500">
        {hint ?? t("image_picker.default_hint", { max: MAX_SIZE_MB })}
      </p>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          onPickFile(f);
        }}
      />
    </div>
  );
}
