"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslation } from "@/context/LanguageContext";

import { PageShell } from "@/components/layout/PageShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/Card";
import { ImagePicker } from "@/components/ui/ImagePicker";
import CintaAnuncios, { type AnuncioCinta, type MomentoPopup } from "@/app/m/[slug]/CintaAnuncios";
import { parseSpotify } from "@/lib/spotify";
import { normalizeCheckoutForm, isPreset, type CheckoutFormConfig } from "@/lib/checkoutForm";
import CheckoutFormCard from "./CheckoutFormCard";

import { ensureBusinessCtx, getMyBusiness, updateMyBusiness, uploadAudio } from "@/lib/api";
import { notify } from "@/lib/notify";
import { publicMenuUrl } from "@/lib/share";
import { useTheme } from "@/context/ThemeContext";
import { ALL_BUSINESS_TYPES, BUSINESS_TYPE_LABELS, BUSINESS_TYPE_EMOJI, type BusinessType } from "@/lib/businessType";

function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9\-]/g, "")
    .replace(/\-+/g, "-");
}

type StoredUser = { name: string; email: string; role?: string };

// ── Horarios ────────────────────────────────────────────────────────────────
type TimeRange   = { from: string; to: string };
type DaySchedule = { open: boolean; ranges: TimeRange[] };

const DAYS_KEYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;
type DayKey = typeof DAYS_KEYS[number];

const TIME_OPTIONS: string[] = [];
for (let h = 0; h < 24; h++) {
  TIME_OPTIONS.push(`${String(h).padStart(2, "0")}:00`);
  TIME_OPTIONS.push(`${String(h).padStart(2, "0")}:30`);
}

function defaultSched(): DaySchedule {
  return { open: false, ranges: [{ from: "09:00", to: "18:00" }] };
}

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

function parseHoursFromApi(raw: any): Record<string, DaySchedule> {
  const result: Record<string, DaySchedule> = {};
  for (const key of DAYS_KEYS) {
    const v = raw?.[key];
    if (v == null) {
      result[key] = defaultSched();
    } else if (typeof v === "string") {
      result[key] = parseOldHourStr(v);
    } else if (typeof v === "object" && "open" in v && "ranges" in v) {
      result[key] = v as DaySchedule;
    } else {
      result[key] = defaultSched();
    }
  }
  return result;
}

type CartOrderModeId = "takeaway" | "delivery" | "dinein" | "custom";
const DEFAULT_CART_MODES: CartOrderModeId[] = ["takeaway", "delivery", "dinein", "custom"];

// Topes de la cinta de anuncios. El backend valida lo mismo al guardar.
const MAX_ANUNCIOS = 5;
const MAX_LARGO_ANUNCIO = 140;

export default function MenuSettingsPage() {
  const router = useRouter();
  const { t } = useTranslation();
  const { theme } = useTheme();
  const isLight = theme === "light";

  const DAYS = [
    { key: "monday",    label: t("common.days.monday") },
    { key: "tuesday",   label: t("common.days.tuesday") },
    { key: "wednesday", label: t("common.days.wednesday") },
    { key: "thursday",  label: t("common.days.thursday") },
    { key: "friday",    label: t("common.days.friday") },
    { key: "saturday",  label: t("common.days.saturday") },
    { key: "sunday",    label: t("common.days.sunday") },
  ];

  const ANCHORS = [
    { id: "rubro",         label: t("menu_settings.anchor_rubro") },
    { id: "info",          label: t("menu_settings.anchor_info") },
    { id: "redes",         label: t("menu_settings.anchor_redes") },
    { id: "transferencia", label: t("menu_settings.anchor_transferencia") },
    { id: "ubicacion",     label: t("menu_settings.anchor_ubicacion") },
    { id: "horarios",      label: t("menu_settings.anchor_horarios") },
    { id: "apariencia",    label: t("menu_settings.anchor_apariencia") },
    { id: "anuncios",      label: t("menu_settings.anchor_anuncios") },
    { id: "musica",        label: t("menu_settings.anchor_musica") },
    { id: "carrito",       label: t("menu_settings.anchor_carrito") },
  ];

  const CART_ORDER_MODES: { id: CartOrderModeId; icon: string; label: string }[] = [
    { id: "takeaway", icon: "🏃", label: t("menu_settings.cart_mode_takeaway") },
    { id: "delivery", icon: "🚗", label: t("menu_settings.cart_mode_delivery") },
    { id: "dinein",   icon: "🍽️", label: t("menu_settings.cart_mode_dinein") },
    { id: "custom",   icon: "✍️", label: t("menu_settings.cart_mode_custom") },
  ];

  const [hydrated, setHydrated] = useState(false);
  const [user, setUser] = useState<StoredUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Business fields
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [address, setAddress] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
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
  const [businessType, setBusinessType] = useState<BusinessType>("GASTRO");
  const [hours, setHours] = useState<Record<string, DaySchedule>>(() => {
    const init: Record<string, DaySchedule> = {};
    for (const key of DAYS_KEYS) init[key] = defaultSched();
    return init;
  });
  const [primaryColor, setPrimaryColor] = useState("#6366f1");
  const [cardColor, setCardColor] = useState("#0f172a");
  const [secondaryColor, setSecondaryColor] = useState("#10b981");
  const [menuTheme, setMenuTheme] = useState<"dark" | "light" | "warm" | "custom">("dark");
  const [productImageMode, setProductImageMode] = useState<"auto" | "all" | "none">("auto");
  const [categoryImageMode, setCategoryImageMode] = useState<"auto" | "all" | "none">("auto");
  const [cartOrderModes, setCartOrderModes] = useState<CartOrderModeId[]>(DEFAULT_CART_MODES);
  const [orderDateEnabled, setOrderDateEnabled] = useState(false);
  const [cartEnabled, setCartEnabled] = useState(true);
  // Formulario de datos del cliente al pedir (menuConfig.checkoutForm).
  const [checkoutForm, setCheckoutForm] = useState<CheckoutFormConfig>(() => normalizeCheckoutForm(null));
  // Música de fondo del menú público. Vive en menuConfig.music.
  const [musicUrl, setMusicUrl] = useState("");
  const [musicName, setMusicName] = useState("");
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [subiendoMusica, setSubiendoMusica] = useState(false);
  // Reproductor de Spotify: apagado por defecto. NO es música de fondo (Spotify
  // no permite reproducir solo, completo ni con volumen propio): es un
  // reproductor visible que el comensal toca si quiere.
  const [spotifyEnabled, setSpotifyEnabled] = useState(false);
  const [spotifyUrl, setSpotifyUrl] = useState("");
  // Cinta de anuncios del menú (menuConfig.announcements).
  const [anunciosEnabled, setAnunciosEnabled] = useState(false);
  const [anunciosSize, setAnunciosSize] = useState<"sm" | "md" | "lg">("md");
  // Cada aviso puede ser texto, imagen o las dos cosas.
  const [anuncios, setAnuncios] = useState<AnuncioCinta[]>([]);
  // Vacío = usa el color principal del menú. Guardar el vacío (y no una copia
  // del color) hace que la cinta siga al menú si después se cambia la paleta.
  const [anunciosColor, setAnunciosColor] = useState("");
  // Cuándo se abre solo el detalle de los anuncios.
  const [anunciosPopup, setAnunciosPopup] = useState<MomentoPopup>("off");
  // Keep other menuConfig fields (currency, reviewsEnabled) so we don't overwrite them
  const [menuConfigRest, setMenuConfigRest] = useState<Record<string, any>>({});

  useEffect(() => setHydrated(true), []);

  useEffect(() => {
    if (!hydrated) return;
    const raw = localStorage.getItem("nuvio_user");
    const token = localStorage.getItem("nuvio_token");
    if (!raw || !token) { router.replace("/login"); return; }
    try {
      const u = JSON.parse(raw) as StoredUser;
      if (u?.role === "SUPERADMIN") { router.replace("/admin"); return; }
      setUser({ name: u.name, email: u.email, role: u.role });
    } catch {
      router.replace("/login");
    }
  }, [hydrated, router]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        setLoading(true);
        await ensureBusinessCtx();
        const b = await getMyBusiness();

        setName(b.name ?? "");
        setSlug(b.slug ?? "");
        setAddress(b.address ?? "");
        setWhatsapp((b as any).whatsapp ?? "");
        setDescription((b as any).description ?? "");
        const logoVal = (b as any).logo ?? "";
        setLogo(logoVal);
        if (typeof window !== "undefined") {
          localStorage.setItem("nuvio_business_logo", logoVal);
        }
        setBusinessType(((b as any).businessType as BusinessType) ?? "GASTRO");
        setInstagram((b as any).instagram ?? "");
        setFacebook((b as any).facebook ?? "");
        setWebsite((b as any).website ?? "");
        setTelegram((b as any).telegram ?? "");
        setTwitterX((b as any).twitterX ?? "");
        setContactEmail((b as any).contactEmail ?? "");
        setCbu((b as any).cbu ?? "");
        setAlias((b as any).alias ?? "");
        setMapEmbed((b as any).mapEmbed ?? "");

        if ((b as any).hours) setHours(parseHoursFromApi((b as any).hours));

        if ((b as any).menuConfig) {
          const mc = (b as any).menuConfig;
          setPrimaryColor(mc.primaryColor || "#6366f1");
          setCardColor(mc.cardColor || "#0f172a");
          setSecondaryColor(mc.secondaryColor || "#10b981");
          // Migración: el valor "warm" viejo estaba mal-etiquetado como "Personalizado".
          // Si defaultCustom está activo, mostramos "custom"; si el valor guardado es "warm" sin defaultCustom, lo tratamos como custom.
          if (mc.defaultCustom === true) {
            setMenuTheme("custom");
          } else if (mc.theme === "warm") {
            setMenuTheme("custom");
          } else {
            setMenuTheme(mc.theme || "dark");
          }
          setProductImageMode(mc.productImageMode || "auto");
          setCategoryImageMode(mc.categoryImageMode || "auto");
          if (Array.isArray(mc.cartOrderModes) && mc.cartOrderModes.length > 0) {
            setCartOrderModes(
              (mc.cartOrderModes as string[]).filter((m): m is CartOrderModeId =>
                (DEFAULT_CART_MODES as string[]).includes(m)
              )
            );
          } else {
            setCartOrderModes(DEFAULT_CART_MODES);
          }
          setOrderDateEnabled(mc.orderDateEnabled === true);
          setCartEnabled(mc.cartEnabled !== false);
          setCheckoutForm(normalizeCheckoutForm(mc.checkoutForm));
          setMusicUrl(mc.music?.url ?? "");
          setMusicName(mc.music?.nombre ?? "");
          setMusicEnabled(mc.music?.enabled !== false);
          setSpotifyEnabled(mc.spotify?.enabled === true);
          setSpotifyUrl(mc.spotify?.url ?? "");
          setAnunciosEnabled(mc.announcements?.enabled === true);
          setAnunciosSize(mc.announcements?.size === "sm" || mc.announcements?.size === "lg" ? mc.announcements.size : "md");
          setAnunciosColor(typeof mc.announcements?.color === "string" ? mc.announcements.color : "");
          setAnunciosPopup(
            ["entrada", "mitad", "final"].includes(mc.announcements?.popup) ? mc.announcements.popup : "off"
          );
          // El formato viejo guardaba strings sueltos: se normaliza al leer.
          setAnuncios(
            (Array.isArray(mc.announcements?.items) ? mc.announcements.items : [])
              .slice(0, MAX_ANUNCIOS)
              .map((it: any) => (typeof it === "string" ? { texto: it } : { texto: it?.texto ?? "", imagen: it?.imagen ?? "" }))
          );
          const {
            primaryColor: _p, cardColor: _c, secondaryColor: _s, theme: _t,
            defaultCustom: _dc, productImageMode: _pim, categoryImageMode: _cim,
            cartOrderModes: _com, orderDateEnabled: _ode, cartEnabled: _ce,
            music: _music, announcements: _anuncios, spotify: _spotify, checkoutForm: _cf,
            ...rest
          } = mc;
          setMenuConfigRest(rest);
        }
      } catch (e: any) {
        notify.error(e?.message || t("menu_settings.load_error"));
      } finally {
        setLoading(false);
      }
    })();
  }, [user]);

  const publicUrl = useMemo(() => {
    const clean = slugify(slug);
    return clean ? publicMenuUrl(clean) : null;
  }, [slug]);

  // ── Helpers horarios ────────────────────────────────────────────────────────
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

  // Los vacíos se descartan al guardar: si quedaron renglones sin completar,
  // no tiene sentido mandarlos ni que ocupen lugar en la cinta.
  // Se descarta el aviso que no tenga NI texto NI imagen: un renglón vacío no
  // aporta y además dejaría un hueco corriendo en la cinta.
  const anunciosLimpios = anuncios
    .map((a) => ({ texto: (a.texto ?? "").trim().slice(0, MAX_LARGO_ANUNCIO), imagen: (a.imagen ?? "").trim() }))
    .filter((a) => a.texto || a.imagen);

  function editarAnuncio(i: number, campos: Partial<AnuncioCinta>) {
    setAnuncios((prev) => prev.map((a, idx) => (idx === i ? { ...a, ...campos } : a)));
  }

  async function handleMusica(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // permite volver a elegir el mismo archivo
    if (!file) return;
    // El tope real lo pone el backend; esto evita subir 40 MB para enterarse
    // recién al final de que no entraba.
    if (file.size > 10 * 1024 * 1024) {
      notify.error(t("menu_settings.music_too_big"));
      return;
    }
    try {
      setSubiendoMusica(true);
      const url = await uploadAudio(file);
      setMusicUrl(url);
      setMusicName(file.name.replace(/\.[^.]+$/, ""));
      setMusicEnabled(true);
      notify.success(t("menu_settings.music_uploaded"));
    } catch (err: any) {
      notify.error(err?.message || t("menu_settings.music_upload_error"));
    } finally {
      setSubiendoMusica(false);
    }
  }

  // Prendido sin un link válido no tiene sentido: el menú no mostraría nada y
  // el dueño creería que está andando.
  const spotifyRef = parseSpotify(spotifyUrl);

  async function onSave() {
    if (spotifyEnabled && !spotifyRef) {
      notify.error(t("menu_settings.spotify_invalid"));
      return;
    }
    const cleanName = name.trim();
    const cleanSlug = slugify(slug);
    if (!cleanName) return notify.error(t("menu_settings.name_empty_error"));
    if (!cleanSlug) return notify.error(t("menu_settings.slug_empty_error"));

    try {
      setSaving(true);
      const updated = await updateMyBusiness({
        name: cleanName,
        slug: cleanSlug,
        businessType,
        address: address.trim() || null,
        whatsapp: whatsapp.trim() || null,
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
          ...menuConfigRest,
          primaryColor,
          cardColor,
          secondaryColor,
          theme: menuTheme === "custom" ? "dark" : menuTheme,
          defaultCustom: menuTheme === "custom",
          productImageMode,
          categoryImageMode,
          cartOrderModes,
          orderDateEnabled,
          cartEnabled,
          // Los campos propios sin nombre se descartan.
          checkoutForm: {
            enabled: checkoutForm.enabled,
            fields: checkoutForm.fields
              .map((f) => ({ ...f, label: f.label.trim() }))
              .filter((f) => isPreset(f.id) || f.label),
          },
          music: musicUrl ? { url: musicUrl, nombre: musicName, enabled: musicEnabled } : null,
          spotify: { enabled: spotifyEnabled, url: spotifyUrl.trim() },
          announcements: {
            enabled: anunciosEnabled && anunciosLimpios.length > 0,
            size: anunciosSize,
            color: anunciosColor,
            popup: anunciosPopup,
            items: anunciosLimpios,
          },
        },
      } as any);

      setSlug(updated.slug);
      localStorage.setItem("nuvio_business_name", cleanName);
      localStorage.setItem("nuvio_business_slug", updated.slug);
      localStorage.setItem("nuvio_business_logo", logo.trim());
      notify.success(t("menu_settings.saved"));
    } catch (e: any) {
      notify.error(e?.message || t("menu_settings.save_error"));
    } finally {
      setSaving(false);
    }
  }

  const handleLogout = () => {
    localStorage.removeItem("nuvio_user");
    localStorage.removeItem("nuvio_token");
    localStorage.removeItem("nuvio_business_slug");
    localStorage.removeItem("nuvio_business_id");
    localStorage.removeItem("nuvio_business_name");
    localStorage.removeItem("nuvio_business_logo");
    localStorage.removeItem("nuvio_ai_chat");
    sessionStorage.removeItem("nuvio_payment_alert_shown");
    router.replace("/login");
  };

  if (!hydrated) return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950">
      <p className="text-sm text-slate-300">{t("common.loading")}</p>
    </div>
  );
  if (!user) return null;

  return (
    <PageShell>
      <PageHeader
        title={t("menu_settings.title")}
        subtitle={t("menu_settings.subtitle")}
        user={user}
        onLogout={handleLogout}
      />

      <main className="space-y-6">
        {/* Nav + back links */}
        <div className="flex items-center justify-between gap-3">
          <Link href="/dashboard" className={isLight
            ? "inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 shadow-sm transition-all"
            : "inline-flex items-center gap-2 rounded-xl border border-slate-700/60 bg-slate-900/60 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:border-slate-500 hover:text-slate-100 transition-all"
          }>
            {t("common.back_dashboard")}
          </Link>
          <Link href="/dashboard/settings" className={isLight
            ? "inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 shadow-sm transition-all"
            : "inline-flex items-center gap-2 rounded-xl border border-slate-700/60 bg-slate-900/60 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:border-slate-500 hover:text-slate-100 transition-all"
          }>
            {t("menu_settings.back_settings")}
          </Link>
        </div>

        {/* Anchor nav */}
        <div className={`sticky top-0 z-10 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-2 backdrop-blur border-b ${
          isLight ? "bg-white/95 border-slate-200" : "bg-slate-950/90 border-slate-800"
        }`}>
          <nav className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {ANCHORS.map((a) => (
              <a
                key={a.id}
                href={`#${a.id}`}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  isLight
                    ? "text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                    : "text-slate-400 hover:text-white hover:bg-slate-800"
                }`}
              >
                {a.label}
              </a>
            ))}
          </nav>
        </div>

        {loading ? (
          <Card><p className="text-sm text-slate-300">{t("common.loading")}</p></Card>
        ) : (
          <>
            {/* Rubro del negocio */}
            <div id="rubro" className="scroll-mt-16">
              <Card>
                <h2 className="text-sm font-semibold text-slate-100 mb-1">{t("menu_settings.business_type_title")}</h2>
                <p className="text-xs text-slate-500 mb-4">
                  {t("menu_settings.business_type_hint")}
                </p>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                  {ALL_BUSINESS_TYPES.map((btype) => {
                    const active = businessType === btype;
                    return (
                      <button
                        key={btype}
                        type="button"
                        onClick={() => setBusinessType(btype)}
                        className={`rounded-xl border px-3 py-3 text-left transition-all ${
                          active
                            ? "border-indigo-500 bg-indigo-950/40 ring-2 ring-indigo-500/20"
                            : "border-slate-700 bg-slate-800/60 hover:border-slate-600"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-lg">{BUSINESS_TYPE_EMOJI[btype]}</span>
                          <span className={`text-sm font-medium ${active ? "text-indigo-200" : "text-slate-200"}`}>
                            {BUSINESS_TYPE_LABELS[btype]}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </Card>
            </div>

            {/* Información del negocio */}
            <div id="info" className="scroll-mt-16">
              <Card>
                <h2 className="text-sm font-semibold text-slate-100 mb-4">{t("menu_settings.info_title")}</h2>
                <div className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <label className="block text-sm text-slate-300 mb-1">{t("menu_settings.business_name_label")}</label>
                      <input
                        className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={t("menu_settings.business_name_placeholder")}
                      />
                    </div>
                    <div>
                      <label className="block text-sm text-slate-300 mb-1">{t("menu_settings.slug_label")}</label>
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-slate-400">/m/</span>
                        <input
                          className="flex-1 rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                          value={slug}
                          onChange={(e) => setSlug(e.target.value)}
                          placeholder={t("menu_settings.slug_placeholder")}
                        />
                      </div>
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
                      <label className="block text-sm text-slate-300 mb-1">{t("menu_settings.whatsapp_label")}</label>
                      <input
                        className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                        value={whatsapp}
                        onChange={(e) => setWhatsapp(e.target.value)}
                        placeholder="5491112345678"
                      />
                      <p className="mt-1 text-xs text-slate-500">{t("menu_settings.whatsapp_hint")}</p>
                    </div>
                    <div>
                      <label className="block text-sm text-slate-300 mb-1">{t("menu_settings.address_label")}</label>
                      <input
                        className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Ej: Castelli 1362, Florida"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm text-slate-300 mb-1">{t("menu_settings.description_label")}</label>
                    <textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder={t("menu_settings.description_placeholder")}
                      rows={3}
                      className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                    />
                  </div>

                  <ImagePicker
                    label={t("menu_settings.logo_label")}
                    value={logo}
                    onChange={setLogo}
                    hint={t("menu_settings.logo_hint")}
                  />
                </div>
              </Card>
            </div>

            {/* Redes sociales */}
            <div id="redes" className="scroll-mt-16">
              <Card>
                <h2 className={`text-sm font-semibold mb-1 ${isLight ? "text-slate-800" : "text-slate-100"}`}>{t("menu_settings.social_title")}</h2>
                <p className={`text-xs mb-5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                  {t("menu_settings.social_hint")}
                </p>
                {(() => {
                  const cardCls = isLight
                    ? "flex items-center gap-3 rounded-xl bg-white border border-slate-200 px-3 py-2.5 shadow-sm"
                    : "flex items-center gap-3 rounded-xl bg-slate-800/60 border border-slate-700 px-3 py-2.5";
                  const labelCls = `text-xs mb-0.5 ${isLight ? "text-slate-500" : "text-slate-400"}`;
                  const inputCls = `w-full bg-transparent text-sm outline-none ${isLight ? "text-slate-800 placeholder-slate-400" : "text-white placeholder-slate-600"}`;
                  return (
                    <div className="grid gap-3 md:grid-cols-2">
                      {/* Instagram */}
                      <div className={cardCls}>
                        <div className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center bg-linear-to-br from-purple-500 via-pink-500 to-orange-400">
                          <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
                          </svg>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className={labelCls}>Instagram</div>
                          <input type="text" value={instagram} onChange={(e) => setInstagram(e.target.value)} placeholder="@tuusuario" className={inputCls} />
                        </div>
                      </div>

                      {/* Facebook */}
                      <div className={cardCls}>
                        <div className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center bg-blue-600">
                          <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                          </svg>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className={labelCls}>Facebook</div>
                          <input type="text" value={facebook} onChange={(e) => setFacebook(e.target.value)} placeholder="facebook.com/tupagina" className={inputCls} />
                        </div>
                      </div>

                      {/* Twitter / X */}
                      <div className={cardCls}>
                        <div className={`shrink-0 w-8 h-8 rounded-lg flex items-center justify-center border ${isLight ? "bg-slate-900 border-slate-700" : "bg-black border-slate-600"}`}>
                          <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                          </svg>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className={labelCls}>Twitter / X</div>
                          <input type="text" value={twitterX} onChange={(e) => setTwitterX(e.target.value)} placeholder="@tuusuario" className={inputCls} />
                        </div>
                      </div>

                      {/* Telegram */}
                      <div className={cardCls}>
                        <div className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center bg-sky-500">
                          <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>
                          </svg>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className={labelCls}>Telegram</div>
                          <input type="text" value={telegram} onChange={(e) => setTelegram(e.target.value)} placeholder="@tuusuario" className={inputCls} />
                        </div>
                      </div>

                      {/* Email de contacto */}
                      <div className={cardCls}>
                        <div className="shrink-0 w-8 h-8 rounded-lg flex items-center justify-center bg-emerald-600">
                          <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
                          </svg>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className={labelCls}>{t("menu_settings.contact_email_label")}</div>
                          <input type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder="pedidos@tulocal.com" className={inputCls} />
                        </div>
                      </div>

                      {/* Sitio web */}
                      <div className={cardCls}>
                        <div className={`shrink-0 w-8 h-8 rounded-lg flex items-center justify-center ${isLight ? "bg-slate-400" : "bg-slate-600"}`}>
                          <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9"/>
                          </svg>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className={labelCls}>{t("menu_settings.website_label")}</div>
                          <input type="text" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://tuweb.com" className={inputCls} />
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </Card>
            </div>

            {/* Datos de transferencia */}
            <div id="transferencia" className="scroll-mt-16">
              <Card>
                <h2 className="text-sm font-semibold text-slate-100 mb-1">{t("menu_settings.transfer_title")}</h2>
                <p className="text-xs text-slate-400 mb-4">
                  {t("menu_settings.transfer_hint")}
                </p>
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label className="block text-sm text-slate-300 mb-1">{t("menu_settings.cbu_label")}</label>
                    <input
                      type="text"
                      value={cbu}
                      onChange={(e) => setCbu(e.target.value)}
                      placeholder={t("menu_settings.cbu_placeholder")}
                      maxLength={22}
                      className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white font-mono outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-slate-300 mb-1">{t("menu_settings.alias_label")}</label>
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
            </div>

            {/* Mapa */}
            <div id="ubicacion" className="scroll-mt-16">
              <Card>
                <h2 className="text-sm font-semibold text-slate-100 mb-1">{t("menu_settings.map_title")}</h2>
                <div className="text-xs text-slate-400 mb-4 space-y-1">
                  <p>
                    Desde una PC, entrá a{" "}
                    <a href="https://maps.google.com" target="_blank" rel="noreferrer" className="text-indigo-400 underline hover:text-indigo-300">
                      Google Maps
                    </a>
                    , buscá tu dirección y presioná{" "}
                    <strong className="text-slate-300">Menú &gt; Compartir o Incorporar Mapa &gt; Incorporar mapa</strong>.
                    Copiá el código{" "}
                    <span className="font-mono text-slate-300">&lt;iframe ...&gt;</span> y pegalo acá.
                  </p>
                </div>
                <textarea
                  value={mapEmbed}
                  onChange={(e) => setMapEmbed(e.target.value)}
                  placeholder={'<iframe src="https://www.google.com/maps/embed?pb=..." ...></iframe>'}
                  rows={3}
                  className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-xs text-slate-300 font-mono outline-none focus:border-indigo-500 resize-none"
                />
                {(() => {
                  const srcMatch = mapEmbed.match(/src="(https:\/\/www\.google\.com\/maps\/embed[^"]+)"/);
                  if (!srcMatch) return null;
                  return (
                    <div className="mt-3 rounded-xl overflow-hidden border border-slate-700">
                      <iframe src={srcMatch[1]} width="100%" height="220" style={{ border: 0 }} allowFullScreen loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
                    </div>
                  );
                })()}
              </Card>
            </div>

            {/* Horarios */}
            <div id="horarios" className="scroll-mt-16">
              <Card>
                <h2 className="text-sm font-semibold text-slate-100 mb-1">{t("menu_settings.hours_title")}</h2>
                <p className="text-xs text-slate-400 mb-4">
                  {t("menu_settings.hours_hint")}
                </p>
                <div className="space-y-2">
                  {DAYS.map((day) => {
                    const sched = hours[day.key];
                    return (
                      <div key={day.key} className="rounded-xl border border-slate-700 bg-slate-800/40 px-4 py-3">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => toggleDay(day.key)}
                            className={`shrink-0 w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
                              sched.open ? "bg-indigo-600 border-indigo-600" : "bg-transparent border-slate-600 hover:border-slate-500"
                            }`}
                          >
                            {sched.open && (
                              <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                              </svg>
                            )}
                          </button>
                          <span className={`text-sm font-medium w-24 ${sched.open ? "text-white" : "text-slate-400"}`}>{day.label}</span>
                          {!sched.open && <span className="text-xs text-slate-500 italic">{t("menu_settings.closed")}</span>}
                        </div>
                        {sched.open && (
                          <div className="mt-3 space-y-2 pl-8">
                            {sched.ranges.map((range, idx) => (
                              <div key={idx} className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs text-slate-500 w-14">{sched.ranges.length > 1 ? t("menu_settings.shift").replace("{n}", String(idx + 1)) : ""}</span>
                                <select value={range.from} onChange={(e) => updateRange(day.key, idx, "from", e.target.value)} className="rounded-lg bg-slate-900 border border-slate-700 px-2 py-1.5 text-sm text-white outline-none focus:border-indigo-500 cursor-pointer">
                                  {TIME_OPTIONS.map((t) => <option key={t} value={t}>{t}</option>)}
                                </select>
                                <span className="text-slate-400 text-xs">{t("menu_settings.time_to")}</span>
                                <select value={range.to} onChange={(e) => updateRange(day.key, idx, "to", e.target.value)} className="rounded-lg bg-slate-900 border border-slate-700 px-2 py-1.5 text-sm text-white outline-none focus:border-indigo-500 cursor-pointer">
                                  {TIME_OPTIONS.map((t) => <option key={t} value={t}>{t}</option>)}
                                </select>
                                {idx > 0 && (
                                  <button type="button" onClick={() => removeRange(day.key, idx)} className="ml-1 text-slate-500 hover:text-red-400 transition-colors text-lg leading-none" title={t("menu_settings.remove_shift")}>×</button>
                                )}
                              </div>
                            ))}
                            {sched.ranges.length < 2 && (
                              <button type="button" onClick={() => addRange(day.key)} className="text-xs text-indigo-400 hover:text-indigo-300 transition-colors mt-1">
                                {t("menu_settings.add_shift")}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </Card>
            </div>

            {/* Apariencia */}
            <div id="apariencia" className="scroll-mt-16">
              <Card>
                <h2 className="text-sm font-semibold text-slate-100 mb-4">{t("menu_settings.appearance_title")}</h2>
                <div className="grid gap-4 md:grid-cols-3">
                  {[
                    { label: t("menu_settings.color_primary"), value: primaryColor, setter: setPrimaryColor },
                    { label: t("menu_settings.color_card"), value: cardColor, setter: setCardColor },
                    { label: t("menu_settings.color_secondary"), value: secondaryColor, setter: setSecondaryColor },
                  ].map(({ label, value, setter }) => (
                    <div key={label}>
                      <label className="block text-sm text-slate-300 mb-1">{label}</label>
                      <div className="flex items-center gap-3">
                        <input type="color" value={value} onChange={(e) => setter(e.target.value)} className="h-10 w-20 rounded border border-slate-700 bg-slate-800 cursor-pointer" />
                        <input type="text" value={value} onChange={(e) => setter(e.target.value)} className="flex-1 rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500 font-mono" />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-4">
                  <label className="block text-sm text-slate-300 mb-1">{t("menu_settings.theme_label")}</label>
                  <select
                    value={menuTheme}
                    onChange={(e) => setMenuTheme(e.target.value as "dark" | "light" | "warm" | "custom")}
                    className="w-full max-w-xs rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                  >
                    <option value="dark">{t("menu_settings.theme_dark")}</option>
                    <option value="light">{t("menu_settings.theme_light")}</option>
                    <option value="warm">{t("menu_settings.theme_warm")}</option>
                    <option value="custom">{t("menu_settings.theme_custom")}</option>
                  </select>
                  <p className="mt-1 text-xs text-slate-400">{t("menu_settings.theme_custom_hint")}</p>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <div>
                    <label className="block text-sm text-slate-300 mb-1">{t("menu_settings.product_images_label")}</label>
                    <select
                      value={productImageMode}
                      onChange={(e) => setProductImageMode(e.target.value as "auto" | "all" | "none")}
                      className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                    >
                      <option value="auto">{t("menu_settings.images_auto")}</option>
                      <option value="all">{t("menu_settings.images_all")}</option>
                      <option value="none">{t("menu_settings.images_none")}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm text-slate-300 mb-1">{t("menu_settings.category_images_label")}</label>
                    <select
                      value={categoryImageMode}
                      onChange={(e) => setCategoryImageMode(e.target.value as "auto" | "all" | "none")}
                      className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                    >
                      <option value="auto">{t("menu_settings.images_auto")}</option>
                      <option value="all">{t("menu_settings.images_all")}</option>
                      <option value="none">{t("menu_settings.images_none")}</option>
                    </select>
                  </div>
                </div>
              </Card>
            </div>

            {/* Cinta de anuncios */}
            <div id="anuncios" className="scroll-mt-16">
              <Card>
                <div className="flex items-start justify-between gap-3 mb-1">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-100">{t("menu_settings.ann_title")}</h2>
                    <p className="text-xs text-slate-400 mt-1">{t("menu_settings.ann_hint")}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAnunciosEnabled((v) => !v)}
                    aria-pressed={anunciosEnabled}
                    aria-label={t("menu_settings.ann_title")}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${anunciosEnabled ? "bg-indigo-600" : "bg-slate-600"}`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${anunciosEnabled ? "translate-x-6" : "translate-x-1"}`} />
                  </button>
                </div>

                {anunciosEnabled && (
                  <div className="mt-4 space-y-4">
                    {/* Tamaño */}
                    <div>
                      <label className="block text-xs text-slate-400 mb-1.5">{t("menu_settings.ann_size")}</label>
                      <div className="grid grid-cols-3 gap-2">
                        {([
                          { id: "sm" as const, label: t("menu_settings.ann_size_sm") },
                          { id: "md" as const, label: t("menu_settings.ann_size_md") },
                          { id: "lg" as const, label: t("menu_settings.ann_size_lg") },
                        ]).map((op) => (
                          <button
                            key={op.id}
                            type="button"
                            onClick={() => setAnunciosSize(op.id)}
                            className={`rounded-xl border px-3 py-2 text-sm font-medium transition-all ${
                              anunciosSize === op.id
                                ? "border-indigo-500 ring-2 ring-indigo-500/30 bg-indigo-500/10 text-white"
                                : "border-slate-700 text-slate-300 hover:border-slate-600"
                            }`}
                          >
                            {op.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Color */}
                    <div>
                      <label className="block text-xs text-slate-400 mb-1.5">{t("menu_settings.ann_color")}</label>
                      <div className="flex flex-wrap items-center gap-3">
                        <input
                          type="color"
                          value={anunciosColor || primaryColor}
                          onChange={(e) => setAnunciosColor(e.target.value)}
                          className="h-10 w-20 rounded border border-slate-700 bg-slate-800 cursor-pointer"
                        />
                        <input
                          type="text"
                          value={anunciosColor}
                          onChange={(e) => setAnunciosColor(e.target.value)}
                          placeholder={t("menu_settings.ann_color_menu")}
                          className="flex-1 min-w-32 rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500 font-mono"
                        />
                        {anunciosColor && (
                          <button type="button" onClick={() => setAnunciosColor("")} className="text-xs text-indigo-400 hover:underline">
                            {t("menu_settings.ann_color_reset")}
                          </button>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs text-slate-500">{t("menu_settings.ann_color_hint")}</p>
                    </div>

                    {/* Pop-up automático */}
                    <div>
                      <label className="block text-xs text-slate-400 mb-1.5">{t("menu_settings.ann_popup")}</label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {([
                          { id: "off" as const, label: t("menu_settings.ann_popup_off") },
                          { id: "entrada" as const, label: t("menu_settings.ann_popup_entrada") },
                          { id: "mitad" as const, label: t("menu_settings.ann_popup_mitad") },
                          { id: "final" as const, label: t("menu_settings.ann_popup_final") },
                        ]).map((op) => (
                          <button
                            key={op.id}
                            type="button"
                            onClick={() => setAnunciosPopup(op.id)}
                            className={`rounded-xl border px-3 py-2 text-xs font-medium transition-all ${
                              anunciosPopup === op.id
                                ? "border-indigo-500 ring-2 ring-indigo-500/30 bg-indigo-500/10 text-white"
                                : "border-slate-700 text-slate-300 hover:border-slate-600"
                            }`}
                          >
                            {op.label}
                          </button>
                        ))}
                      </div>
                      <p className="mt-1.5 text-xs text-slate-500">{t("menu_settings.ann_popup_hint")}</p>
                    </div>

                    {/* Mensajes */}
                    <div>
                      <label className="block text-xs text-slate-400 mb-1.5">{t("menu_settings.ann_messages")}</label>
                      <div className="space-y-3">
                        {anuncios.map((aviso, i) => (
                          <div key={i} className="rounded-xl border border-slate-700 bg-slate-800/40 p-3">
                            <div className="flex items-center justify-between gap-2 mb-2">
                              <span className="text-xs font-semibold text-slate-400">
                                {t("menu_settings.ann_item", { n: String(i + 1) })}
                              </span>
                              <button
                                type="button"
                                onClick={() => setAnuncios((prev) => prev.filter((_, idx) => idx !== i))}
                                className="text-xs text-red-400 hover:underline"
                              >
                                {t("menu_settings.ann_remove")}
                              </button>
                            </div>

                            <input
                              value={aviso.texto ?? ""}
                              onChange={(e) => editarAnuncio(i, { texto: e.target.value.slice(0, MAX_LARGO_ANUNCIO) })}
                              maxLength={MAX_LARGO_ANUNCIO}
                              placeholder={t("menu_settings.ann_placeholder")}
                              className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                            />

                            <div className="mt-3">
                              <ImagePicker
                                label={t("menu_settings.ann_image")}
                                value={aviso.imagen ?? ""}
                                onChange={(url) => editarAnuncio(i, { imagen: url })}
                                hint={t("menu_settings.ann_image_hint")}
                              />
                            </div>

                            {/* Aviso vacío: mejor decirlo acá que dejar que
                                desaparezca en silencio al guardar. */}
                            {!(aviso.texto ?? "").trim() && !(aviso.imagen ?? "").trim() && (
                              <p className="mt-2 text-xs text-amber-400/90">{t("menu_settings.ann_empty")}</p>
                            )}
                          </div>
                        ))}
                      </div>

                      {anuncios.length < MAX_ANUNCIOS ? (
                        <button
                          type="button"
                          onClick={() => setAnuncios((prev) => [...prev, { texto: "", imagen: "" }])}
                          className="mt-2 text-xs text-indigo-400 hover:underline"
                        >
                          + {t("menu_settings.ann_add")}
                        </button>
                      ) : (
                        <p className="mt-2 text-xs text-slate-500">{t("menu_settings.ann_max", { max: String(MAX_ANUNCIOS) })}</p>
                      )}
                    </div>

                    {/* Vista previa: la misma cinta que ve el comensal */}
                    {anunciosLimpios.length > 0 && (
                      <div>
                        <label className="block text-xs text-slate-400 mb-1.5">{t("menu_settings.ann_preview")}</label>
                        {/* Los dos modos: el mismo color puede quedar bárbaro
                            sobre el menú oscuro y perderse en el claro. */}
                        <div className="grid gap-3 sm:grid-cols-2 min-w-0">
                          <div className="min-w-0 rounded-xl border border-slate-700 bg-white p-3">
                            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                              {t("menu_settings.ann_preview_light")}
                            </p>
                            <CintaAnuncios items={anunciosLimpios} size={anunciosSize} color={anunciosColor || primaryColor} popup="off" theme="light" />
                          </div>
                          <div className="min-w-0 rounded-xl border border-slate-700 bg-slate-950 p-3">
                            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                              {t("menu_settings.ann_preview_dark")}
                            </p>
                            <CintaAnuncios items={anunciosLimpios} size={anunciosSize} color={anunciosColor || primaryColor} popup="off" theme="dark" />
                          </div>
                        </div>
                        <p className="mt-1.5 text-xs text-slate-500">{t("menu_settings.ann_tap_hint")}</p>
                      </div>
                    )}
                  </div>
                )}
              </Card>
            </div>

            {/* Música de fondo */}
            <div id="musica" className="scroll-mt-16">
              <Card>
                <h2 className="text-sm font-semibold text-slate-100 mb-1">{t("menu_settings.music_title")}</h2>
                <p className="text-xs text-slate-400 mb-4">{t("menu_settings.music_hint")}</p>

                {musicUrl ? (
                  <div className="space-y-3">
                    <div className="rounded-xl border border-slate-700 bg-slate-800/40 px-4 py-3">
                      <div className="flex items-center justify-between gap-3 mb-2">
                        <p className="text-sm font-medium text-slate-100 truncate">🎵 {musicName || t("menu_settings.music_untitled")}</p>
                        <button
                          type="button"
                          onClick={() => setMusicEnabled((v) => !v)}
                          aria-label={t("menu_settings.music_enabled")}
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${musicEnabled ? "bg-indigo-600" : "bg-slate-600"}`}
                        >
                          <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${musicEnabled ? "translate-x-6" : "translate-x-1"}`} />
                        </button>
                      </div>
                      {/* Preview al mismo volumen moderado que va a sonar en el menú */}
                      <audio
                        src={musicUrl}
                        controls
                        preload="none"
                        className="w-full h-9"
                        onPlay={(e) => { e.currentTarget.volume = 0.35; }}
                      />
                    </div>
                    <div className="flex gap-3">
                      <label className="cursor-pointer text-xs text-indigo-400 hover:underline">
                        {subiendoMusica ? t("menu_settings.music_uploading") : t("menu_settings.music_replace")}
                        <input type="file" accept="audio/mpeg,audio/mp4,audio/x-m4a,audio/aac,audio/ogg,.mp3,.m4a,.aac,.ogg" className="hidden" disabled={subiendoMusica} onChange={handleMusica} />
                      </label>
                      <button type="button" onClick={() => { setMusicUrl(""); setMusicName(""); }} className="text-xs text-red-400 hover:underline">
                        {t("menu_settings.music_remove")}
                      </button>
                    </div>
                  </div>
                ) : (
                  <label className={`flex flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-slate-600 px-4 py-6 text-center transition-colors ${subiendoMusica ? "opacity-60" : "cursor-pointer hover:border-indigo-500 hover:bg-slate-800/40"}`}>
                    <span className="text-2xl">🎵</span>
                    <span className="text-sm font-medium text-slate-200">
                      {subiendoMusica ? t("menu_settings.music_uploading") : t("menu_settings.music_upload")}
                    </span>
                    <span className="text-xs text-slate-500">{t("menu_settings.music_formats")}</span>
                    <input type="file" accept="audio/mpeg,audio/mp4,audio/x-m4a,audio/aac,audio/ogg,.mp3,.m4a,.aac,.ogg" className="hidden" disabled={subiendoMusica} onChange={handleMusica} />
                  </label>
                )}

                <p className="mt-3 text-xs text-slate-500">{t("menu_settings.music_autoplay_note")}</p>

                {/* ── Reproductor de Spotify ── */}
                <div className="mt-5 border-t border-slate-800 pt-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-100">{t("menu_settings.spotify_label")}</h3>
                      <p className="text-xs text-slate-400 mt-0.5">{t("menu_settings.spotify_hint")}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSpotifyEnabled((v) => !v)}
                      aria-pressed={spotifyEnabled}
                      aria-label={t("menu_settings.spotify_label")}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                        spotifyEnabled ? "bg-indigo-600" : "bg-slate-600"
                      }`}
                    >
                      <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                        spotifyEnabled ? "translate-x-6" : "translate-x-1"
                      }`} />
                    </button>
                  </div>

                  {spotifyEnabled && (
                    <div className="mt-3">
                      <input
                        type="url"
                        name="link-spotify"
                        autoComplete="off"
                        data-1p-ignore
                        data-lpignore="true"
                        value={spotifyUrl}
                        onChange={(e) => setSpotifyUrl(e.target.value)}
                        placeholder={t("menu_settings.spotify_placeholder")}
                        className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                      />
                      {spotifyUrl.trim() && (
                        spotifyRef ? (
                          <p className="mt-1.5 text-xs text-emerald-400">
                            ✓ {t("menu_settings.spotify_valid", { tipo: t(`menu_settings.spotify_tipo_${spotifyRef.tipo}`) })}
                          </p>
                        ) : (
                          <p className="mt-1.5 text-xs text-red-400">{t("menu_settings.spotify_invalid")}</p>
                        )
                      )}
                      <p className="mt-2 text-xs text-slate-500">{t("menu_settings.spotify_note")}</p>
                    </div>
                  )}
                </div>
              </Card>
            </div>

            {/* Carrito */}
            <div id="carrito" className="scroll-mt-16 space-y-6">
              <Card>
                <h2 className="text-sm font-semibold text-slate-100 mb-1">{t("menu_settings.cart_title")}</h2>
                <p className="text-xs text-slate-400 mb-4">{t("menu_settings.cart_hint")}</p>

                <div className="grid gap-2 sm:grid-cols-2">
                  {CART_ORDER_MODES.map(({ id, icon, label }) => {
                    const checked = cartOrderModes.includes(id);
                    return (
                      <label
                        key={id}
                        className={`flex items-center gap-3 rounded-xl border px-4 py-3 cursor-pointer transition-all ${
                          checked
                            ? "bg-indigo-950/40 border-indigo-500/60"
                            : "bg-slate-800/40 border-slate-700 hover:bg-slate-800"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              const ordered = (DEFAULT_CART_MODES as CartOrderModeId[]).filter(
                                (m) => cartOrderModes.includes(m) || m === id
                              );
                              setCartOrderModes(ordered);
                            } else {
                              const next = cartOrderModes.filter((m) => m !== id);
                              if (next.length === 0) {
                                notify.error(t("menu_settings.min_one_mode"));
                                return;
                              }
                              setCartOrderModes(next);
                            }
                          }}
                          className="w-4 h-4 rounded border-slate-600 bg-slate-900 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className="text-base">{icon}</span>
                        <span className="text-sm text-slate-200 font-medium">{label}</span>
                      </label>
                    );
                  })}
                </div>
                <p className="mt-2 text-xs text-slate-500">{t("menu_settings.cart_other_hint")}</p>

                <div className="mt-5 pt-4 border-t border-slate-800">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={orderDateEnabled}
                      onChange={(e) => setOrderDateEnabled(e.target.checked)}
                      className="w-4 h-4 mt-0.5 rounded border-slate-600 bg-slate-900 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div>
                      <span className="text-sm text-slate-200 font-medium">{t("menu_settings.order_date_label")}</span>
                      <p className="text-xs text-slate-400 mt-0.5">{t("menu_settings.order_date_hint")}</p>
                    </div>
                  </label>
                </div>

                <div className="mt-4 pt-4 border-t border-slate-800">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cartEnabled}
                      onChange={(e) => setCartEnabled(e.target.checked)}
                      className="w-4 h-4 mt-0.5 rounded border-slate-600 bg-slate-900 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div>
                      <span className="text-sm text-slate-200 font-medium">{t("menu_settings.cart_enabled_label")}</span>
                      <p className="text-xs text-slate-400 mt-0.5">{t("menu_settings.cart_enabled_hint")}</p>
                    </div>
                  </label>
                </div>
              </Card>

              <CheckoutFormCard value={checkoutForm} onChange={setCheckoutForm} />
            </div>

            {/* Guardar */}
            <div className="flex justify-end pb-4">
              <button
                onClick={onSave}
                disabled={saving}
                className="rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-8 py-2.5 text-sm font-medium text-white"
              >
                {saving ? t("common.saving") : t("menu_settings.save_changes")}
              </button>
            </div>
          </>
        )}
      </main>
    </PageShell>
  );
}
