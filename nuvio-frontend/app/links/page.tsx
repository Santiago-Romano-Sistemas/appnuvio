"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getMyLinkPage, upsertMyLinkPage } from "@/lib/linksApi";
import { notify } from "@/lib/notify";

export default function LinksLandingPage() {
  const router = useRouter();
  const [hydrated, setHydrated] = useState(false);
  const [isLogged, setIsLogged] = useState(false);
  const [checking, setChecking] = useState(true);

  // Onboarding form
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => setHydrated(true), []);

  useEffect(() => {
    if (!hydrated) return;
    const token = typeof window !== "undefined" ? localStorage.getItem("nuvio_token") : null;
    if (!token) { setIsLogged(false); setChecking(false); return; }
    setIsLogged(true);
    (async () => {
      try {
        const { linkPage } = await getMyLinkPage();
        if (linkPage) {
          router.replace("/links/dashboard");
          return;
        }
        // Logged pero sin page → mostrar onboarding
        const raw = localStorage.getItem("nuvio_user");
        if (raw) {
          try {
            const u = JSON.parse(raw);
            if (u.name) {
              setTitle(u.name);
              setSlug((u.name || "").toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 40));
            }
          } catch {}
        }
      } catch {
        // Ignoramos — dejamos al user en onboarding
      } finally {
        setChecking(false);
      }
    })();
  }, [hydrated, router]);

  async function handleCreate() {
    if (!title.trim()) { notify.error("Necesitás un nombre"); return; }
    if (!slug.trim()) { notify.error("Necesitás un slug"); return; }
    setCreating(true);
    try {
      await upsertMyLinkPage({ title: title.trim(), slug: slug.trim() });
      notify.success("¡Tu página está lista!");
      router.push("/links/dashboard");
    } catch (e: any) {
      notify.error(e?.message || "No se pudo crear la página");
    } finally {
      setCreating(false);
    }
  }

  if (!hydrated) return null;

  // ── No-logged: landing marketing ──
  if (!isLogged) {
    return (
      <div className="min-h-screen flex items-center justify-center relative overflow-hidden bg-slate-950 px-4 py-10">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute -top-48 -right-48 w-125 h-125 rounded-full blur-3xl bg-violet-600/20" />
          <div className="absolute -bottom-48 -left-48 w-125 h-125 rounded-full blur-3xl bg-purple-600/15" />
        </div>

        <div className="relative w-full max-w-105 mx-4 rounded-2xl border border-slate-700/60 bg-slate-900/80 backdrop-blur-xl shadow-2xl shadow-black/50 p-10 text-center">
          <div className="flex justify-center mb-5">
            <div className="h-16 w-16 rounded-2xl overflow-hidden bg-white shadow-lg shadow-violet-500/35">
              <img src="/nuvio-icon.png" alt="Nuvio Links" className="h-full w-full object-contain" />
            </div>
          </div>
          <p className="text-xs font-semibold tracking-widest uppercase text-violet-400 mb-3">Nuvio Links</p>
          <h1 className="text-3xl font-bold tracking-tight text-white leading-tight mb-3">
            Todos tus links,<br />en una sola página.
          </h1>
          <p className="text-slate-400 text-sm leading-relaxed mb-8">
            Armá tu página tipo Linktree con tema propio, analytics reales y embeds de YouTube, Instagram y Spotify.
          </p>
          <div className="flex justify-center gap-2 flex-wrap mb-8">
            {[
              { icon: "🎨", label: "Temas" },
              { icon: "📊", label: "Analytics" },
              { icon: "🎬", label: "Embeds" },
              { icon: "⚡", label: "Rápido" },
            ].map((f) => (
              <div key={f.label} className="flex items-center gap-1.5 rounded-full bg-slate-800/70 border border-slate-700/50 px-3 py-1.5">
                <span className="text-sm">{f.icon}</span>
                <span className="text-xs text-slate-300 font-medium">{f.label}</span>
              </div>
            ))}
          </div>
          <Link
            href="/registro?next=/links"
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-linear-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 transition-all duration-200 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-500/25 mb-3"
          >
            Crear mi página gratis
          </Link>
          <Link
            href="/login?next=/links"
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 transition px-4 py-3 text-sm font-medium text-slate-200"
          >
            Ya tengo cuenta
          </Link>
          <p className="mt-6 text-xs text-slate-600">
            Parte del ecosistema <Link href="/" className="text-slate-500 hover:text-slate-400">Nuvio Studio</Link>
          </p>
        </div>
      </div>
    );
  }

  // ── Logged + checking ──
  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950">
        <p className="text-sm text-slate-400">Cargando…</p>
      </div>
    );
  }

  // ── Logged sin page: onboarding ──
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4 py-10">
      <div className="relative w-full max-w-lg rounded-2xl border border-slate-700/60 bg-slate-900/80 backdrop-blur-xl shadow-2xl p-8">
        <div className="flex items-center gap-3 mb-4">
          <div className="h-10 w-10 rounded-xl overflow-hidden bg-white">
            <img src="/nuvio-icon.png" alt="Nuvio" className="h-full w-full object-contain" />
          </div>
          <div>
            <p className="text-[11px] font-semibold tracking-widest uppercase text-violet-400">Nuvio Links</p>
            <h1 className="text-lg font-bold text-white">Armá tu página</h1>
          </div>
        </div>

        <p className="text-sm text-slate-400 mb-6 leading-relaxed">
          Vamos a crearte una página pública en <span className="font-mono text-slate-300">app.nuviostudio.com/l/tu-slug</span>.
          Después podés editar todo desde el dashboard.
        </p>

        <div className="space-y-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Nombre visible</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej: Juan Pérez"
              maxLength={120}
              className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2.5 text-sm text-white outline-none focus:border-violet-500"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Slug (dirección pública)</label>
            <div className="flex items-center gap-2 rounded-xl bg-slate-800 border border-slate-700 px-3 py-2.5">
              <span className="text-xs text-slate-500 font-mono whitespace-nowrap">/l/</span>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                placeholder="juanperez"
                maxLength={60}
                className="flex-1 bg-transparent text-sm text-white font-mono outline-none"
              />
            </div>
            <p className="mt-1 text-[11px] text-slate-500">Solo letras minúsculas, números y guiones. Entre 3 y 60 caracteres.</p>
          </div>

          <button
            onClick={handleCreate}
            disabled={creating || !title.trim() || slug.length < 3}
            className="w-full rounded-xl bg-linear-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 disabled:opacity-60 disabled:cursor-not-allowed px-4 py-3 text-sm font-semibold text-white transition"
          >
            {creating ? "Creando…" : "Crear mi página"}
          </button>

          <p className="text-[11px] text-slate-500 text-center">
            El plan <span className="text-slate-300 font-semibold">FREE</span> es para siempre. Subís a PRO o BUSINESS cuando quieras.
          </p>
        </div>
      </div>
    </div>
  );
}
