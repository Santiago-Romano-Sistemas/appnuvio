"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { LinksPageShell } from "@/components/layout/LinksPageShell";
import { LinkPagePreview } from "@/components/links/LinkPagePreview";
import { notify } from "@/lib/notify";
import { uploadImage } from "@/lib/upload";
import {
  getMyLinkPage,
  upsertMyLinkPage,
  createBlock,
  updateBlock,
  deleteBlock,
  reorderBlocks,
  type LinkPage,
  type LinkBlock,
  type LinkBlockType,
  type LinkPageTheme,
} from "@/lib/linksApi";
import { BlockEditor } from "./BlockEditor";
import { ThemePicker } from "./ThemePicker";
import { confirmAction } from "@/lib/confirm";

export default function LinksDashboardPage() {
  const router = useRouter();
  const [hydrated, setHydrated] = useState(false);
  const [page, setPage] = useState<LinkPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Form state
  const [title, setTitle] = useState("");
  const [bio, setBio] = useState("");
  const [slug, setSlug] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [theme, setTheme] = useState<LinkPageTheme | null>(null);

  // Upload states
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [bannerUploading, setBannerUploading] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  // Block editor modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingBlock, setEditingBlock] = useState<LinkBlock | null>(null);
  const [editorSaving, setEditorSaving] = useState(false);

  useEffect(() => setHydrated(true), []);

  useEffect(() => {
    if (!hydrated) return;
    const token = localStorage.getItem("nuvio_token");
    if (!token) { router.replace("/login?next=/links/dashboard"); return; }
    (async () => {
      try {
        const { linkPage } = await getMyLinkPage();
        if (!linkPage) {
          router.replace("/links");
          return;
        }
        setPage(linkPage);
        setTitle(linkPage.title);
        setBio(linkPage.bio ?? "");
        setSlug(linkPage.slug);
        setAvatarUrl(linkPage.avatarUrl ?? "");
        setTheme(linkPage.theme ?? { palette: "night", buttonShape: "rounded", accent: "#8b5cf6" });
      } catch (e: any) {
        notify.error(e?.message || "Error cargando tu página de Links");
      } finally {
        setLoading(false);
      }
    })();
  }, [hydrated, router]);

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarUploading(true);
    try {
      const url = await uploadImage(file);
      setAvatarUrl(url);
    } catch (err: any) {
      notify.error(err?.message || "Error subiendo imagen");
    } finally {
      setAvatarUploading(false);
      e.target.value = "";
    }
  }

  async function handleBannerUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBannerUploading(true);
    try {
      const url = await uploadImage(file);
      const nextTheme = { ...(theme || {}), bannerUrl: url };
      setTheme(nextTheme);
      await upsertMyLinkPage({ title: page?.title || title, bio: page?.bio ?? bio, theme: nextTheme });
    } catch (err: any) {
      notify.error(err?.message || "Error subiendo banner");
    } finally {
      setBannerUploading(false);
      e.target.value = "";
    }
  }

  function handleRemoveBanner() {
    const nextTheme = { ...(theme || {}), bannerUrl: null };
    setTheme(nextTheme);
    upsertMyLinkPage({ title: page?.title || title, bio: page?.bio ?? bio, theme: nextTheme }).catch(() => {});
  }

  async function handleSavePageInfo() {
    if (!title.trim()) { notify.error("El título es obligatorio"); return; }
    setSaving(true);
    try {
      const { linkPage } = await upsertMyLinkPage({
        title: title.trim(),
        bio: bio.trim() || null,
        slug: slug.trim() || undefined,
        avatarUrl: avatarUrl.trim() || null,
        theme,
      });
      setPage(linkPage);
      setSlug(linkPage.slug);
      notify.success("Cambios guardados");
    } catch (e: any) {
      notify.error(e?.message || "Error guardando");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveTheme(nextTheme: LinkPageTheme) {
    setTheme(nextTheme);
    try {
      const { linkPage } = await upsertMyLinkPage({
        title: page?.title || title,
        bio: page?.bio ?? bio,
        theme: nextTheme,
      });
      setPage(linkPage);
    } catch {}
  }

  async function openCreateBlock() {
    setEditingBlock(null);
    setEditorOpen(true);
  }

  async function openEditBlock(block: LinkBlock) {
    setEditingBlock(block);
    setEditorOpen(true);
  }

  async function handleSaveBlock(data: { type: LinkBlockType; title: string; url?: string | null; icon?: string | null; isActive?: boolean; config?: any }) {
    setEditorSaving(true);
    try {
      if (editingBlock?.id) {
        const { block } = await updateBlock(editingBlock.id, data);
        setPage((p) => p ? { ...p, blocks: p.blocks.map((b) => b.id === block.id ? block : b) } : p);
      } else {
        const { block } = await createBlock(data);
        setPage((p) => p ? { ...p, blocks: [...p.blocks, block] } : p);
      }
      setEditorOpen(false);
      setEditingBlock(null);
    } catch (e: any) {
      notify.error(e?.message || "Error guardando bloque");
    } finally {
      setEditorSaving(false);
    }
  }

  async function handleDeleteBlock(id: number) {
    if (!(await confirmAction({ title: "¿Eliminar este bloque?", text: "Deja de verse en tu página de links." }))) return;
    try {
      await deleteBlock(id);
      setPage((p) => p ? { ...p, blocks: p.blocks.filter((b) => b.id !== id) } : p);
      notify.success("Bloque eliminado");
    } catch (e: any) {
      notify.error(e?.message || "Error eliminando bloque");
    }
  }

  async function moveBlock(index: number, dir: -1 | 1) {
    if (!page) return;
    const next = [...page.blocks];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setPage({ ...page, blocks: next });
    try {
      await reorderBlocks(next.map((b) => b.id));
    } catch (e: any) {
      notify.error(e?.message || "Error reordenando");
    }
  }

  if (!hydrated) return null;

  const bannerUrl = theme?.bannerUrl;

  return (
    <LinksPageShell>
      {/* hidden file inputs */}
      <input ref={avatarInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
      <input ref={bannerInputRef} type="file" accept="image/*" className="hidden" onChange={handleBannerUpload} />

      {loading ? (
        <div className="animate-pulse space-y-4">
          <div className="h-8 w-64 rounded bg-slate-800" />
          <div className="h-48 rounded bg-slate-800/60" />
        </div>
      ) : page ? (
        <div className="grid lg:grid-cols-[1fr_420px] gap-6">
          {/* ── Editor ── */}
          <div className="space-y-6">
            {/* Info de página */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-slate-800 border border-slate-700/60 flex items-center justify-center text-base">👤</div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">Tu perfil</h2>
                  <p className="text-xs text-slate-500">Cómo te verán los visitantes</p>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">Nombre / Título</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={120}
                    className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2.5 text-sm text-white outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">Slug <span className="text-slate-600">(app.nuviostudio.com/l/<strong>{slug || "tu-slug"}</strong>)</span></label>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                    maxLength={60}
                    className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2.5 text-sm text-white font-mono outline-none focus:border-violet-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Bio</label>
                <textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  maxLength={500}
                  rows={3}
                  className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2.5 text-sm text-white outline-none focus:border-violet-500 resize-none"
                />
              </div>

              {/* Foto de perfil */}
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Foto de perfil</label>
                <div className="flex items-center gap-3">
                  {/* Preview del avatar */}
                  <div className="w-14 h-14 rounded-full shrink-0 overflow-hidden border-2 border-slate-700 bg-slate-800 flex items-center justify-center">
                    {avatarUrl ? (
                      <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-xl">{(title || "?").charAt(0).toUpperCase()}</span>
                    )}
                  </div>
                  <div className="flex-1 space-y-2">
                    <button
                      type="button"
                      onClick={() => avatarInputRef.current?.click()}
                      disabled={avatarUploading}
                      className="w-full rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 px-3 py-2 text-sm font-medium text-slate-300 transition flex items-center justify-center gap-2"
                    >
                      {avatarUploading ? (
                        <><span className="animate-spin">⏳</span> Subiendo…</>
                      ) : (
                        <><span>📷</span> Subir foto</>
                      )}
                    </button>
                    <input
                      type="url"
                      value={avatarUrl}
                      onChange={(e) => setAvatarUrl(e.target.value)}
                      placeholder="https://… (o subí una foto arriba)"
                      className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-xs text-white font-mono outline-none focus:border-violet-500"
                    />
                  </div>
                </div>
              </div>

              {/* Portada / Banner */}
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Portada / Banner</label>
                {bannerUrl ? (
                  <div className="relative rounded-xl overflow-hidden border border-slate-700 mb-2">
                    <img src={bannerUrl} alt="Banner" className="w-full h-24 object-cover" />
                    <div className="absolute inset-0 bg-black/30 flex items-center justify-center gap-2 opacity-0 hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => bannerInputRef.current?.click()}
                        disabled={bannerUploading}
                        className="rounded-lg bg-white/90 hover:bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition"
                      >
                        Cambiar
                      </button>
                      <button
                        type="button"
                        onClick={handleRemoveBanner}
                        className="rounded-lg bg-red-600/90 hover:bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition"
                      >
                        Quitar
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => bannerInputRef.current?.click()}
                    disabled={bannerUploading}
                    className="w-full rounded-xl border border-dashed border-slate-700 bg-slate-800/40 hover:bg-slate-800 disabled:opacity-50 px-3 py-4 text-sm text-slate-400 hover:text-slate-300 transition flex items-center justify-center gap-2"
                  >
                    {bannerUploading ? (
                      <><span className="animate-spin">⏳</span> Subiendo…</>
                    ) : (
                      <><span>🖼️</span> Subir imagen de portada</>
                    )}
                  </button>
                )}
                <p className="mt-1 text-[11px] text-slate-500">Se muestra como encabezado en tu página. Recomendado: 1200×400 px.</p>
              </div>

              <button
                onClick={handleSavePageInfo}
                disabled={saving}
                className="rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-60 px-5 py-2.5 text-sm font-semibold text-white transition"
              >
                {saving ? "Guardando…" : "Guardar perfil"}
              </button>
            </div>

            {/* Tema */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
              <div className="flex items-center gap-2.5 mb-4">
                <div className="w-9 h-9 rounded-xl bg-slate-800 border border-slate-700/60 flex items-center justify-center text-base">🎨</div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">Tema</h2>
                  <p className="text-xs text-slate-500">Los cambios se guardan solos</p>
                </div>
              </div>
              <ThemePicker theme={theme} onChange={handleSaveTheme} />
            </div>

            {/* Bloques */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-slate-800 border border-slate-700/60 flex items-center justify-center text-base">🔗</div>
                  <div>
                    <h2 className="text-sm font-semibold text-slate-100">Bloques</h2>
                    <p className="text-xs text-slate-500">Links y embeds ordenables</p>
                  </div>
                </div>
                <button
                  onClick={openCreateBlock}
                  className="rounded-xl bg-violet-600 hover:bg-violet-500 px-4 py-2 text-sm font-semibold text-white transition"
                >
                  + Nuevo bloque
                </button>
              </div>

              {page.blocks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/40 p-8 text-center">
                  <p className="text-sm text-slate-400">Todavía no agregaste bloques.</p>
                  <button onClick={openCreateBlock} className="mt-3 text-sm text-violet-400 hover:underline">
                    Crear el primero →
                  </button>
                </div>
              ) : (
                <ul className="space-y-2">
                  {page.blocks.map((b, idx) => (
                    <li
                      key={b.id}
                      className={`flex items-center gap-3 rounded-xl border px-3 py-3 ${
                        b.isActive ? "border-slate-700 bg-slate-800/60" : "border-slate-800 bg-slate-900/40 opacity-60"
                      }`}
                    >
                      <div className="flex flex-col gap-0.5">
                        <button
                          onClick={() => moveBlock(idx, -1)}
                          disabled={idx === 0}
                          className="text-xs text-slate-500 hover:text-slate-300 disabled:opacity-30"
                        >▲</button>
                        <button
                          onClick={() => moveBlock(idx, 1)}
                          disabled={idx === page.blocks.length - 1}
                          className="text-xs text-slate-500 hover:text-slate-300 disabled:opacity-30"
                        >▼</button>
                      </div>
                      <div className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-700 flex items-center justify-center text-sm shrink-0">
                        {b.type === "YOUTUBE" ? "🎬" : b.type === "SPOTIFY" ? "🎵" : b.type === "INSTAGRAM" ? "📸" : (b.icon || "🔗")}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          {b.config?.featured && <span className="text-amber-400 text-xs">★</span>}
                          <div className="text-sm font-medium text-slate-100 truncate">{b.title}</div>
                        </div>
                        {b.url && <div className="text-[11px] text-slate-500 font-mono truncate">{b.url}</div>}
                      </div>
                      <button
                        onClick={() => openEditBlock(b)}
                        className="text-xs rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-slate-300"
                      >Editar</button>
                      <button
                        onClick={() => handleDeleteBlock(b.id)}
                        className="text-xs rounded-lg border border-red-900/50 bg-red-950/20 hover:bg-red-950/50 px-3 py-1.5 text-red-400"
                      >✕</button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/30 p-4 text-center">
              <Link
                href={`/l/${slug}`}
                target="_blank"
                className="text-sm text-violet-400 hover:underline"
              >
                Ver página pública en /l/{slug} →
              </Link>
            </div>
          </div>

          {/* ── Preview ── */}
          <div className="hidden lg:block">
            <div className="sticky top-8">
              <div className="rounded-2xl overflow-hidden border border-slate-700 shadow-2xl h-175 flex">
                <LinkPagePreview
                  data={{
                    title,
                    bio: bio || null,
                    avatarUrl: avatarUrl || null,
                    theme,
                    blocks: page.blocks.filter((b) => b.isActive),
                  }}
                  className="overflow-y-auto"
                />
              </div>
              <p className="mt-2 text-center text-xs text-slate-600">Preview en vivo</p>
            </div>
          </div>
        </div>
      ) : null}

      {editorOpen && (
        <BlockEditor
          initial={editingBlock}
          plan={page?.plan}
          onClose={() => { setEditorOpen(false); setEditingBlock(null); }}
          onSave={handleSaveBlock}
          saving={editorSaving}
        />
      )}
    </LinksPageShell>
  );
}
