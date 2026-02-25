"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { PageShell } from "@/components/layout/PageShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/Card";
import { ImagePicker } from "@/components/ui/ImagePicker";

import { ensureBusinessCtx, getMyBusiness, updateMyBusiness, changePassword } from "@/lib/api";
import { notify } from "@/lib/notify";
import { publicMenuUrl } from "@/lib/share";

function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9\-]/g, "")
    .replace(/\-+/g, "-");
}

type StoredUser = { name: string; email: string; role?: string };

// ── Monedas ──────────────────────────────────────────────────────────────────
export const CURRENCIES = [
  "PESOS INTERNACIONAL ($)",
  "PESOS ARGENTINOS ($)",
  "PESOS COLOMBIANOS (COP$)",
  "PESOS MEXICANOS ($)",
  "PESOS CHILENOS (CLP$)",
  "PESOS URUGUAYOS ($UY)",
  "DOLARES AMERICANOS OPCION A (US$)",
  "DOLARES AMERICANOS OPCION B ($USD)",
  "DOLARES AMERICANOS OPCION C (USD)",
  "DOLARES AMERICANOS OPCION D ($US)",
  "EUROS (€)",
  "REALES (R$)",
  "GUARANIES (Gs.)",
  "LIBRA ESTERLINA (£)",
  "DOLAR AUSTRALIANO (A$)",
  "DOLAR CANADIENSE (C$)",
  "DOLAR TAIWANES (NT$)",
  "DOLAR SINGAPUR (S$)",
  "SOL PERUANO (S/)",
  "BOLIVAR (Bs.)",
] as const;

// ── Horarios ────────────────────────────────────────────────────────────────
type TimeRange   = { from: string; to: string };
type DaySchedule = { open: boolean; ranges: TimeRange[] };

const DAYS = [
  { key: "monday",    label: "Lunes" },
  { key: "tuesday",   label: "Martes" },
  { key: "wednesday", label: "Miércoles" },
  { key: "thursday",  label: "Jueves" },
  { key: "friday",    label: "Viernes" },
  { key: "saturday",  label: "Sábado" },
  { key: "sunday",    label: "Domingo" },
];

// Opciones de hora: 00:00 a 23:30 en intervalos de 30 min
const TIME_OPTIONS: string[] = [];
for (let h = 0; h < 24; h++) {
  TIME_OPTIONS.push(`${String(h).padStart(2, "0")}:00`);
  TIME_OPTIONS.push(`${String(h).padStart(2, "0")}:30`);
}

function defaultSched(): DaySchedule {
  return { open: false, ranges: [{ from: "09:00", to: "18:00" }] };
}

/** Convierte el formato antiguo (string) al nuevo (DaySchedule) */
function parseOldHourStr(s: string): DaySchedule {
  const t = s.trim().toLowerCase();
  if (!t || t === "cerrado" || t === "closed") return defaultSched();
  const parts = t.split(/\s*[-–]\s*/);
  if (parts.length === 2) {
    const norm = (x: string) => {
      const [hh, mm = "00"] = x.trim().split(":");
      return `${String(parseInt(hh, 10)).padStart(2, "0")}:${mm.padEnd(2, "0").slice(0, 2)}`;
    };
    return { open: true, ranges: [{ from: norm(parts[0]), to: norm(parts[1]) }] };
  }
  return { open: true, ranges: [{ from: "09:00", to: "18:00" }] };
}

/** Parsea lo que viene de la API (string antiguo u objeto nuevo) */
function parseHoursFromApi(raw: any): Record<string, DaySchedule> {
  const result: Record<string, DaySchedule> = {};
  for (const day of DAYS) {
    const v = raw?.[day.key];
    if (v == null) {
      result[day.key] = defaultSched();
    } else if (typeof v === "string") {
      result[day.key] = parseOldHourStr(v);
    } else if (typeof v === "object" && "open" in v && "ranges" in v) {
      result[day.key] = v as DaySchedule;
    } else {
      result[day.key] = defaultSched();
    }
  }
  return result;
}

export default function SettingsPage() {
  const router = useRouter();

  const [hydrated, setHydrated] = useState(false);
  const [user, setUser] = useState<StoredUser | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Campos básicos (existentes)
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [address, setAddress] = useState("");
  const [whatsapp, setWhatsapp] = useState("");

  // ✨ Campos nuevos del Módulo 4
  const [description, setDescription] = useState("");
  const [logo, setLogo] = useState("");
  const [instagram, setInstagram] = useState("");
  const [facebook, setFacebook] = useState("");
  const [website, setWebsite] = useState("");
  const [telegram, setTelegram] = useState("");
  const [twitterX, setTwitterX] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [cbu, setCbu] = useState("");
  const [alias, setAlias] = useState("");
  const [mapEmbed, setMapEmbed] = useState("");
  const [hours, setHours] = useState<Record<string, DaySchedule>>(() => {
    const init: Record<string, DaySchedule> = {};
    for (const day of DAYS) init[day.key] = defaultSched();
    return init;
  });
  const [primaryColor, setPrimaryColor] = useState("#6366f1");
  const [cardColor, setCardColor] = useState("#0f172a");
  const [secondaryColor, setSecondaryColor] = useState("#10b981");
  const [menuTheme, setMenuTheme] = useState<"dark" | "light" | "warm">("dark");
  const [currency, setCurrency] = useState<string>("PESOS ARGENTINOS ($)");

  // Cambio de contraseña
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => setHydrated(true), []);

  // auth + role guard
  useEffect(() => {
    if (!hydrated) return;

    const raw = localStorage.getItem("nuvio_user");
    const token = localStorage.getItem("nuvio_token");

    if (!raw || !token) {
      router.replace("/login");
      return;
    }

    try {
      const u = JSON.parse(raw) as StoredUser;

      // si es superadmin → admin
      if (u?.role === "SUPERADMIN") {
        router.replace("/admin");
        return;
      }

      setUser({ name: u.name, email: u.email, role: u.role });
    } catch {
      router.replace("/login");
    }
  }, [hydrated, router]);

  const publicUrl = useMemo(() => {
    const clean = slugify(slug);
    return clean ? publicMenuUrl(clean) : null;
  }, [slug]);

  const handleLogout = () => {
    localStorage.removeItem("nuvio_user");
    localStorage.removeItem("nuvio_token");
    localStorage.removeItem("nuvio_business_slug");
    localStorage.removeItem("nuvio_business_id");
    localStorage.removeItem("nuvio_business_name");
    router.replace("/login");
  };

  async function handleChangePassword() {
    if (!currentPassword || !newPassword || !confirmPassword) {
      notify.error("Completá todos los campos");
      return;
    }
    if (newPassword !== confirmPassword) {
      notify.error("Las contraseñas nuevas no coinciden");
      return;
    }
    if (newPassword.length < 6) {
      notify.error("La nueva contraseña debe tener al menos 6 caracteres");
      return;
    }
    setSavingPassword(true);
    try {
      const res = await changePassword(currentPassword, newPassword, confirmPassword);
      notify.success(res.message);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      const msg = err?.message?.replace(/^HTTP \d+ - /, "") || "Error al cambiar la contraseña";
      notify.error(msg);
    } finally {
      setSavingPassword(false);
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      notify.success("Copiado ✅");
    } catch {
      notify.error("No se pudo copiar.");
    }
  }

  useEffect(() => {
    if (!user) return;

    (async () => {
      try {
        setLoading(true);
        setErr(null);

        await ensureBusinessCtx();
        const b = await getMyBusiness();

        // Campos básicos
        setName(b.name ?? "");
        setSlug(b.slug ?? "");
        setAddress(b.address ?? "");
        setWhatsapp((b as any).whatsapp ?? "");

        // ✨ Campos nuevos (si existen)
        setDescription((b as any).description ?? "");
        setLogo((b as any).logo ?? "");
        setInstagram((b as any).instagram ?? "");
        setFacebook((b as any).facebook ?? "");
        setWebsite((b as any).website ?? "");
        setTelegram((b as any).telegram ?? "");
        setTwitterX((b as any).twitterX ?? "");
        setContactEmail((b as any).contactEmail ?? "");
        setCbu((b as any).cbu ?? "");
        setAlias((b as any).alias ?? "");
        setMapEmbed((b as any).mapEmbed ?? "");

        if ((b as any).hours) {
          setHours(parseHoursFromApi((b as any).hours));
        }

        if ((b as any).menuConfig) {
          setPrimaryColor((b as any).menuConfig.primaryColor || "#6366f1");
          setCardColor((b as any).menuConfig.cardColor || "#0f172a");
          setSecondaryColor((b as any).menuConfig.secondaryColor || "#10b981");
          setMenuTheme((b as any).menuConfig.theme || "dark");
          setCurrency((b as any).menuConfig.currency || "PESOS ARGENTINOS ($)");
        }
      } catch (e: any) {
        setErr(e?.message || "No se pudo cargar la configuración");
      } finally {
        setLoading(false);
      }
    })();
  }, [user]);

  // ── Helpers de horarios ────────────────────────────────────────────────────
  function toggleDay(key: string) {
    setHours((prev) => ({ ...prev, [key]: { ...prev[key], open: !prev[key].open } }));
  }
  function updateRange(key: string, idx: number, field: "from" | "to", value: string) {
    setHours((prev) => {
      const ranges = [...prev[key].ranges];
      ranges[idx] = { ...ranges[idx], [field]: value };
      return { ...prev, [key]: { ...prev[key], ranges } };
    });
  }
  function addRange(key: string) {
    setHours((prev) => ({
      ...prev,
      [key]: { ...prev[key], ranges: [...prev[key].ranges, { from: "16:00", to: "21:00" }] },
    }));
  }
  function removeRange(key: string, idx: number) {
    setHours((prev) => {
      const ranges = prev[key].ranges.filter((_, i) => i !== idx);
      return { ...prev, [key]: { ...prev[key], ranges } };
    });
  }

  async function onSave() {
    const cleanName = name.trim();
    const cleanSlug = slugify(slug);
    const cleanAddress = address.trim() || null;
    const cleanWhatsapp = whatsapp.trim() || null;

    if (!cleanName) return notify.error("El nombre no puede estar vacío.");
    if (!cleanSlug) return notify.error("El slug no puede estar vacío.");

    try {
      setSaving(true);
      setErr(null);

      const updated = await updateMyBusiness({
        name: cleanName,
        slug: cleanSlug,
        address: cleanAddress,
        whatsapp: cleanWhatsapp,
        // ✨ Campos nuevos del Módulo 4
        description: description.trim() || null,
        logo: logo.trim() || null,
        instagram: instagram.trim() || null,
        facebook: facebook.trim() || null,
        website: website.trim() || null,
        telegram: telegram.trim() || null,
        twitterX: twitterX.trim() || null,
        contactEmail: contactEmail.trim() || null,
        cbu: cbu.trim() || null,
        alias: alias.trim() || null,
        mapEmbed: mapEmbed.trim() || null,
        hours,
        menuConfig: {
          primaryColor,
          cardColor,
          secondaryColor,
          theme: menuTheme,
          currency,
        },
      } as any);

      setSlug(updated.slug);
      
      // Actualizar localStorage
      localStorage.setItem("nuvio_business_name", cleanName);
      localStorage.setItem("nuvio_business_slug", updated.slug);
      
      notify.success("Guardado ✅");
    } catch (e: any) {
      const msg = e?.message || "Error guardando";
      setErr(msg);
      notify.error(msg);
    } finally {
      setSaving(false);
    }
  }

  if (!hydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-100">
        <p className="text-sm text-slate-300">Cargando…</p>
      </div>
    );
  }

  if (!user) return null;

  return (
    <PageShell>
      <PageHeader
        title="Configuración del negocio"
        subtitle="Personalización completa de tu menú digital"
        user={user}
        onLogout={handleLogout}
      />

      <main className="space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/dashboard" className="text-indigo-400 underline hover:text-indigo-300 text-sm">
            ← Volver al dashboard
          </Link>

          {publicUrl ? (
            <button
              onClick={() => copy(publicUrl)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-slate-200 hover:bg-slate-800"
            >
              Copiar link público
            </button>
          ) : null}
        </div>

        {err ? (
          <Card>
            <p className="text-sm text-red-400">{err}</p>
          </Card>
        ) : null}

        {loading ? (
          <Card>
            <p className="text-sm text-slate-300">Cargando...</p>
          </Card>
        ) : (
          <>
            {/* Información básica */}
            <Card>
              <h2 className="text-sm font-semibold text-slate-100 mb-4">Información Básica</h2>

              <div className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label className="block text-sm text-slate-300 mb-1">Nombre del negocio *</label>
                    <input
                      className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ej: Sabores y Aromas"
                    />
                  </div>

                  <div>
                    <label className="block text-sm text-slate-300 mb-1">Slug público *</label>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-slate-400">/m/</span>
                      <input
                        className="flex-1 rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                        value={slug}
                        onChange={(e) => setSlug(e.target.value)}
                        placeholder="ej: sabores-y-aromas"
                      />
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Link final: <span className="font-mono">/m/{slugify(slug)}</span>
                    </p>
                    {publicUrl ? (
                      <p className="mt-1 text-xs text-slate-500">
                        URL:{" "}
                        <a className="text-indigo-400 underline" href={publicUrl} target="_blank" rel="noreferrer">
                          {publicUrl}
                        </a>
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label className="block text-sm text-slate-300 mb-1">WhatsApp</label>
                    <input
                      className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      placeholder="5491112345678"
                    />
                    <p className="mt-1 text-xs text-slate-500">
                      Formato internacional (Argentina: 549 + código + número).
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm text-slate-300 mb-1">Dirección</label>
                    <input
                      className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Ej: Corrientes 2641, Martínez"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm text-slate-300 mb-1">Descripción</label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Contanos sobre tu negocio..."
                    rows={3}
                    className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <ImagePicker
                    label="Logo del negocio"
                    value={logo}
                    onChange={setLogo}
                    hint="Subí tu logo o pegá un link"
                  />
                </div>
              </div>
            </Card>

            {/* Redes sociales y contacto */}
            <Card>
              <h2 className="text-sm font-semibold text-slate-100 mb-1">Enlaces y Redes Sociales</h2>
              <p className="text-xs text-slate-400 mb-5">
                Completá solo los que uses. Aparecerán como botones en tu menú digital.
              </p>

              <div className="grid gap-3 md:grid-cols-2">
                {/* Instagram */}
                <div className="flex items-center gap-3 rounded-xl bg-slate-800/60 border border-slate-700 px-3 py-2.5">
                  <div className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center bg-linear-to-br from-purple-500 via-pink-500 to-orange-400">
                    <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs text-slate-400 mb-0.5">Instagram</div>
                    <input
                      type="text"
                      value={instagram}
                      onChange={(e) => setInstagram(e.target.value)}
                      placeholder="@tuusuario"
                      className="w-full bg-transparent text-sm text-white outline-none placeholder-slate-600"
                    />
                  </div>
                </div>

                {/* Facebook */}
                <div className="flex items-center gap-3 rounded-xl bg-slate-800/60 border border-slate-700 px-3 py-2.5">
                  <div className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center bg-blue-600">
                    <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs text-slate-400 mb-0.5">Facebook</div>
                    <input
                      type="text"
                      value={facebook}
                      onChange={(e) => setFacebook(e.target.value)}
                      placeholder="facebook.com/tupagina"
                      className="w-full bg-transparent text-sm text-white outline-none placeholder-slate-600"
                    />
                  </div>
                </div>

                {/* Twitter / X */}
                <div className="flex items-center gap-3 rounded-xl bg-slate-800/60 border border-slate-700 px-3 py-2.5">
                  <div className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center bg-black border border-slate-600">
                    <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs text-slate-400 mb-0.5">Twitter / X</div>
                    <input
                      type="text"
                      value={twitterX}
                      onChange={(e) => setTwitterX(e.target.value)}
                      placeholder="@tuusuario"
                      className="w-full bg-transparent text-sm text-white outline-none placeholder-slate-600"
                    />
                  </div>
                </div>

                {/* Telegram */}
                <div className="flex items-center gap-3 rounded-xl bg-slate-800/60 border border-slate-700 px-3 py-2.5">
                  <div className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center bg-sky-500">
                    <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs text-slate-400 mb-0.5">Telegram</div>
                    <input
                      type="text"
                      value={telegram}
                      onChange={(e) => setTelegram(e.target.value)}
                      placeholder="@tuusuario"
                      className="w-full bg-transparent text-sm text-white outline-none placeholder-slate-600"
                    />
                  </div>
                </div>

                {/* Email de contacto */}
                <div className="flex items-center gap-3 rounded-xl bg-slate-800/60 border border-slate-700 px-3 py-2.5">
                  <div className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center bg-emerald-600">
                    <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs text-slate-400 mb-0.5">Email de contacto</div>
                    <input
                      type="email"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="pedidos@tulocal.com"
                      className="w-full bg-transparent text-sm text-white outline-none placeholder-slate-600"
                    />
                  </div>
                </div>

                {/* Sitio web */}
                <div className="flex items-center gap-3 rounded-xl bg-slate-800/60 border border-slate-700 px-3 py-2.5">
                  <div className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center bg-slate-600">
                    <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9"/>
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs text-slate-400 mb-0.5">Sitio web</div>
                    <input
                      type="text"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      placeholder="https://tuweb.com"
                      className="w-full bg-transparent text-sm text-white outline-none placeholder-slate-600"
                    />
                  </div>
                </div>
              </div>
            </Card>

            {/* Datos bancarios */}
            <Card>
              <h2 className="text-sm font-semibold text-slate-100 mb-1">Datos de Transferencia</h2>
              <p className="text-xs text-slate-400 mb-4">Si los completás, se mostrarán al pie del menú público para que tus clientes puedan transferirte.</p>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-sm text-slate-300 mb-1">CBU</label>
                  <input
                    type="text"
                    value={cbu}
                    onChange={(e) => setCbu(e.target.value)}
                    placeholder="22 dígitos"
                    maxLength={22}
                    className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white font-mono outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-sm text-slate-300 mb-1">Alias</label>
                  <input
                    type="text"
                    value={alias}
                    onChange={(e) => setAlias(e.target.value)}
                    placeholder="tu.alias.aqui"
                    maxLength={100}
                    className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white font-mono outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
            </Card>

            {/* Mapa incrustado */}
            <Card>
              <h2 className="text-sm font-semibold text-slate-100 mb-1">Mapa (Ubicación)</h2>
              <div className="text-xs text-slate-400 mb-4 space-y-1">
                <p>
                  Ingresá desde una PC a{" "}
                  <a
                    href="https://maps.google.com"
                    target="_blank"
                    rel="noreferrer"
                    className="text-indigo-400 underline hover:text-indigo-300"
                  >
                    Google Maps
                  </a>
                  , posicioná tu ubicación o dirección y presioná{" "}
                  <strong className="text-slate-300">Menú &gt; Compartir o Incorporar Mapa &gt; Incorporar mapa</strong>.
                  Copiá el código que aparece (empieza con{" "}
                  <span className="font-mono text-slate-300">&lt;iframe src=&quot;...&quot;</span>) y pegalo acá.
                </p>
                <p className="text-slate-500">
                  Solo completá este campo si tu dirección no aparece correctamente en el mapa. Si no disponés de una PC,
                  envianos un mensaje y lo hacemos por vos.
                </p>
              </div>

              <textarea
                value={mapEmbed}
                onChange={(e) => setMapEmbed(e.target.value)}
                placeholder={'<iframe src="https://www.google.com/maps/embed?pb=..." ...></iframe>'}
                rows={3}
                className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-xs text-slate-300 font-mono outline-none focus:border-indigo-500 resize-none"
              />

              {/* Preview del mapa */}
              {(() => {
                const srcMatch = mapEmbed.match(/src="(https:\/\/www\.google\.com\/maps\/embed[^"]+)"/);
                if (!srcMatch) return null;
                return (
                  <div className="mt-3 rounded-xl overflow-hidden border border-slate-700">
                    <iframe
                      src={srcMatch[1]}
                      width="100%"
                      height="220"
                      style={{ border: 0 }}
                      allowFullScreen
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                    />
                  </div>
                );
              })()}
            </Card>

            {/* Horarios */}
            <Card>
              <h2 className="text-sm font-semibold text-slate-100 mb-1">Horarios de Atención</h2>
              <p className="text-xs text-slate-400 mb-4">
                Tildá los días que atendés y configurá el horario. Podés agregar un segundo turno para horario cortado.
              </p>

              <div className="space-y-2">
                {DAYS.map((day) => {
                  const sched = hours[day.key];
                  return (
                    <div key={day.key} className="rounded-xl border border-slate-700 bg-slate-800/40 px-4 py-3">
                      {/* Fila principal: checkbox + nombre */}
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => toggleDay(day.key)}
                          className={`shrink-0 w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
                            sched.open
                              ? "bg-indigo-600 border-indigo-600"
                              : "bg-transparent border-slate-600 hover:border-slate-500"
                          }`}
                        >
                          {sched.open && (
                            <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                          )}
                        </button>
                        <span className={`text-sm font-medium w-24 ${sched.open ? "text-white" : "text-slate-400"}`}>
                          {day.label}
                        </span>
                        {!sched.open && (
                          <span className="text-xs text-slate-500 italic">Cerrado</span>
                        )}
                      </div>

                      {/* Turnos (solo si está abierto) */}
                      {sched.open && (
                        <div className="mt-3 space-y-2 pl-8">
                          {sched.ranges.map((range, idx) => (
                            <div key={idx} className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs text-slate-500 w-14">
                                {sched.ranges.length > 1 ? `Turno ${idx + 1}` : ""}
                              </span>
                              <select
                                value={range.from}
                                onChange={(e) => updateRange(day.key, idx, "from", e.target.value)}
                                className="rounded-lg bg-slate-900 border border-slate-700 px-2 py-1.5 text-sm text-white outline-none focus:border-indigo-500 cursor-pointer"
                              >
                                {TIME_OPTIONS.map((t) => (
                                  <option key={t} value={t}>{t}</option>
                                ))}
                              </select>
                              <span className="text-slate-400 text-xs">a</span>
                              <select
                                value={range.to}
                                onChange={(e) => updateRange(day.key, idx, "to", e.target.value)}
                                className="rounded-lg bg-slate-900 border border-slate-700 px-2 py-1.5 text-sm text-white outline-none focus:border-indigo-500 cursor-pointer"
                              >
                                {TIME_OPTIONS.map((t) => (
                                  <option key={t} value={t}>{t}</option>
                                ))}
                              </select>
                              {idx > 0 && (
                                <button
                                  type="button"
                                  onClick={() => removeRange(day.key, idx)}
                                  className="ml-1 text-slate-500 hover:text-red-400 transition-colors text-lg leading-none"
                                  title="Quitar turno"
                                >
                                  ×
                                </button>
                              )}
                            </div>
                          ))}

                          {sched.ranges.length < 2 && (
                            <button
                              type="button"
                              onClick={() => addRange(day.key)}
                              className="text-xs text-indigo-400 hover:text-indigo-300 transition-colors mt-1"
                            >
                              + Agregar turno cortado
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>

            {/* Personalización del menú */}
            <Card>
              <h2 className="text-sm font-semibold text-slate-100 mb-4">Apariencia del Menú</h2>

              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <label className="block text-sm text-slate-300 mb-1">Color principal</label>
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="h-10 w-20 rounded border border-slate-700 bg-slate-800 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="flex-1 rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm text-slate-300 mb-1">Color tarjetas</label>
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={cardColor}
                      onChange={(e) => setCardColor(e.target.value)}
                      className="h-10 w-20 rounded border border-slate-700 bg-slate-800 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={cardColor}
                      onChange={(e) => setCardColor(e.target.value)}
                      className="flex-1 rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm text-slate-300 mb-1">Color secundario (botones)</label>
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={secondaryColor}
                      onChange={(e) => setSecondaryColor(e.target.value)}
                      className="h-10 w-20 rounded border border-slate-700 bg-slate-800 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={secondaryColor}
                      onChange={(e) => setSecondaryColor(e.target.value)}
                      className="flex-1 rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-sm text-slate-300 mb-1">Tema predeterminado</label>
                  <select
                    value={menuTheme}
                    onChange={(e) => setMenuTheme(e.target.value as "dark" | "light" | "warm")}
                    className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                  >
                    <option value="dark">Oscuro 🌙</option>
                    <option value="light">Claro ☀️</option>
                    <option value="warm">Personalizado 🎨</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm text-slate-300 mb-1">Moneda de referencia</label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <p className="mt-1 text-xs text-slate-500">
                    Símbolo que aparece en los precios del menú.
                  </p>
                </div>
              </div>
            </Card>

            {/* Botón guardar */}
            <div className="flex justify-end">
              <button
                onClick={onSave}
                disabled={saving}
                className="rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-6 py-2 text-sm font-medium text-white"
              >
                {saving ? "Guardando..." : "Guardar cambios"}
              </button>
            </div>

            {/* Cambiar contraseña */}
            <Card>
              <h2 className="text-base font-semibold text-slate-100 mb-1">
                Cambiar contraseña
              </h2>
              <p className="text-xs text-slate-400 mb-4">
                Ingresá tu contraseña actual y luego la nueva dos veces para confirmar.
              </p>

              <div className="space-y-3">
                {(
                  [
                    { label: "Contraseña actual", value: currentPassword, setter: setCurrentPassword, show: showCurrent, toggle: () => setShowCurrent((v) => !v), placeholder: "••••••••" },
                    { label: "Nueva contraseña", value: newPassword, setter: setNewPassword, show: showNew, toggle: () => setShowNew((v) => !v), placeholder: "Mínimo 6 caracteres" },
                    { label: "Confirmar nueva contraseña", value: confirmPassword, setter: setConfirmPassword, show: showConfirm, toggle: () => setShowConfirm((v) => !v), placeholder: "Repetí la nueva contraseña" },
                  ] as const
                ).map(({ label, value, setter, show, toggle, placeholder }) => (
                  <div key={label}>
                    <label className="block text-sm text-slate-300 mb-1">{label}</label>
                    <div className="relative">
                      <input
                        type={show ? "text" : "password"}
                        value={value}
                        onChange={(e) => setter(e.target.value)}
                        placeholder={placeholder}
                        className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 pr-10 text-sm text-white outline-none focus:border-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={toggle}
                        className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-200"
                        tabIndex={-1}
                      >
                        {show ? (
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                          </svg>
                        ) : (
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  onClick={handleChangePassword}
                  disabled={savingPassword}
                  className="rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-60 px-5 py-2 text-sm font-medium text-white border border-slate-600"
                >
                  {savingPassword ? "Guardando..." : "Cambiar contraseña"}
                </button>
              </div>
            </Card>
          </>
        )}
      </main>
    </PageShell>
  );
}