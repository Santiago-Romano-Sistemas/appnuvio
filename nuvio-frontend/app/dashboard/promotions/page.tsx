"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PageShell } from "@/components/layout/PageShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { useTheme } from "@/context/ThemeContext";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  listPromotions, createPromotion, updatePromotion, deletePromotion,
  type Promotion, type PromotionInput,
} from "@/lib/api";
import { listProducts, listCategories } from "@/lib/api";
import { useTranslation } from "@/context/LanguageContext";
import { notify } from "@/lib/notify";

type StoredUser = { name: string; email: string };

// ── helpers ────────────────────────────────────────────────────────────────────

function promoStatus(p: Promotion): "active" | "upcoming" | "expired" {
  const now = new Date();
  const start = new Date(p.startDate);
  const end = new Date(p.endDate);
  if (!p.isActive) return "expired";
  if (now < start) return "upcoming";
  if (now > end) return "expired";
  return "active";
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "2-digit" });
}

function fmtDiscount(p: Promotion) {
  return p.discountType === "PERCENTAGE"
    ? `${p.discountValue}% OFF`
    : `-$${Number(p.discountValue).toLocaleString("es-AR")}`;
}

const TODAY = new Date().toISOString().slice(0, 10);
const IN_7 = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

const EMPTY_FORM: PromotionInput = {
  name: "",
  description: "",
  discountType: "PERCENTAGE",
  discountValue: 10,
  startDate: TODAY,
  endDate: IN_7,
  productIds: [],
  categoryIds: [],
  isActive: true,
};

type Scope = "ALL" | "PRODUCTS" | "CATEGORIES";

function scopeOf(p: { productIds?: number[]; categoryIds?: number[] }): Scope {
  if ((p.productIds?.length ?? 0) > 0) return "PRODUCTS";
  if ((p.categoryIds?.length ?? 0) > 0) return "CATEGORIES";
  return "ALL";
}

// ── Component ──────────────────────────────────────────────────────────────────

export default function PromotionsPage() {
  const router = useRouter();
  const { theme } = useTheme();
  const isLight = theme === "light";
  const { t } = useTranslation();

  const [user, setUser] = useState<StoredUser | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem("nuvio_user");
    const token = localStorage.getItem("nuvio_token");
    if (!raw || !token) return router.replace("/login");
    try {
      const u = JSON.parse(raw);
      setUser({ name: u.name, email: u.email });
    } catch {
      router.replace("/login");
    }
  }, [router]);

  const handleLogout = () => {
    ["nuvio_user","nuvio_token","nuvio_business_slug","nuvio_business_id","nuvio_business_name","nuvio_business_logo","nuvio_ai_chat"]
      .forEach((k) => localStorage.removeItem(k));
    sessionStorage.removeItem("nuvio_payment_alert_shown");
    router.replace("/login");
  };

  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [products, setProducts] = useState<{ id: number; name: string; categoryId?: number | null }[]>([]);
  const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);
  const [scope, setScope] = useState<Scope>("ALL");
  const [pickerQuery, setPickerQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Promotion | null>(null);
  const [form, setForm] = useState<PromotionInput>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Delete confirm
  const [deleting, setDeleting] = useState<Promotion | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // ── load ──────────────────────────────────────────────────────────────────────

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [promoRes, prodRes, catRes] = await Promise.all([
        listPromotions(),
        listProducts(),
        listCategories().catch(() => ({ categories: [] })),
      ]);
      setPromotions(promoRes.promotions);
      setProducts((prodRes as any).products ?? prodRes ?? []);
      setCategories(catRes.categories ?? []);
    } catch (e: any) {
      setError(e.message || t("promotions.load_error"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  // ── modal ────────────────────────────────────────────────────────────────────

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setScope("ALL");
    setPickerQuery("");
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(p: Promotion) {
    setEditing(p);
    setForm({
      name: p.name,
      description: p.description ?? "",
      discountType: p.discountType,
      discountValue: p.discountValue,
      startDate: p.startDate.slice(0, 10),
      endDate: p.endDate.slice(0, 10),
      productIds: p.productIds ?? [],
      categoryIds: p.categoryIds ?? [],
      isActive: p.isActive,
    });
    setScope(scopeOf(p));
    setPickerQuery("");
    setFormError(null);
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditing(null);
    setFormError(null);
  }

  async function handleSave() {
    setFormError(null);
    if (!form.name.trim()) { setFormError(t("promotions.name_required")); return; }
    if (!form.discountValue || form.discountValue <= 0) { setFormError(t("promotions.discount_gt_zero")); return; }
    if (!form.startDate || !form.endDate) { setFormError(t("promotions.dates_required")); return; }
    if (form.startDate >= form.endDate) { setFormError(t("promotions.end_after_start")); return; }
    if (scope === "PRODUCTS" && !form.productIds?.length) { setFormError(t("promotions.pick_products_required")); return; }
    if (scope === "CATEGORIES" && !form.categoryIds?.length) { setFormError(t("promotions.pick_categories_required")); return; }

    setSaving(true);
    try {
      // Solo viaja la lista del alcance elegido; las otras quedan vacías.
      const payload: PromotionInput = {
        ...form,
        productIds: scope === "PRODUCTS" ? form.productIds : [],
        categoryIds: scope === "CATEGORIES" ? form.categoryIds : [],
      };
      if (editing) {
        const res = await updatePromotion(editing.id, payload);
        setPromotions(prev => prev.map(p => p.id === editing.id ? res.promotion : p));
        notify.success(t("promotions.saved_toast"));
      } else {
        const res = await createPromotion(payload);
        setPromotions(prev => [res.promotion, ...prev]);
        notify.success(t("promotions.created_toast"));
      }
      closeModal();
    } catch (e: any) {
      setFormError(e.message || t("promotions.save_error"));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(p: Promotion) {
    setDeleting(p);
    setConfirmDelete(true);
  }

  async function confirmDoDelete() {
    if (!deleting) return;
    try {
      await deletePromotion(deleting.id);
      setPromotions(prev => prev.filter(p => p.id !== deleting.id));
      notify.success(t("promotions.deleted_toast"));
    } catch (e: any) {
      notify.error(e.message || t("promotions.delete_error"));
    } finally {
      setDeleting(null);
      setConfirmDelete(false);
    }
  }

  async function toggleActive(p: Promotion) {
    try {
      const res = await updatePromotion(p.id, { isActive: !p.isActive });
      setPromotions(prev => prev.map(x => x.id === p.id ? res.promotion : x));
      notify.info(res.promotion.isActive ? t("promotions.activated_toast") : t("promotions.paused_toast"));
    } catch (e: any) {
      notify.error(e.message || t("promotions.update_error"));
    }
  }

  // ── styles ───────────────────────────────────────────────────────────────────

  const card = isLight ? "bg-white border-slate-200" : "bg-slate-900 border-slate-800";
  const muted = isLight ? "text-slate-500" : "text-slate-400";
  const text = isLight ? "text-slate-900" : "text-slate-100";
  const inputCls = isLight
    ? "w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
    : "w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500";
  const selectCls = isLight
    ? "w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
    : "w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500";
  const labelCls = `block text-xs font-semibold uppercase tracking-wide mb-1.5 ${muted}`;
  const divider = isLight ? "border-slate-100" : "border-slate-800";
  const rowHover = isLight ? "hover:bg-slate-50" : "hover:bg-slate-800/50";

  const appliesTo = (p: Promotion) => {
    const s = scopeOf(p);
    if (s === "ALL") return <span className="text-indigo-400">{t("promotions.scope_all")}</span>;
    const ids = s === "PRODUCTS" ? p.productIds : p.categoryIds;
    const source = s === "PRODUCTS" ? products : categories;
    const names = ids.map((id) => source.find((x) => x.id === id)?.name).filter(Boolean) as string[];
    if (names.length === 1) return names[0];
    return t(s === "PRODUCTS" ? "promotions.n_products" : "promotions.n_categories", { count: ids.length });
  };

  const pickerItems = (scope === "CATEGORIES" ? categories : products).filter((x) =>
    x.name.toLowerCase().includes(pickerQuery.trim().toLowerCase())
  );
  const selectedIds = (scope === "CATEGORIES" ? form.categoryIds : form.productIds) ?? [];
  function togglePick(id: number) {
    const key = scope === "CATEGORIES" ? "categoryIds" : "productIds";
    setForm((f) => {
      const cur = f[key] ?? [];
      return { ...f, [key]: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] };
    });
  }
  function pickAllVisible(on: boolean) {
    const key = scope === "CATEGORIES" ? "categoryIds" : "productIds";
    const visible = pickerItems.map((x) => x.id);
    setForm((f) => {
      const cur = new Set(f[key] ?? []);
      visible.forEach((id) => (on ? cur.add(id) : cur.delete(id)));
      return { ...f, [key]: [...cur] };
    });
  }

  const statusBadge = (p: Promotion) => {
    const s = promoStatus(p);
    if (s === "active") return <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">{t("promotions.status_active")}</span>;
    if (s === "upcoming") return <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">{t("promotions.status_upcoming")}</span>;
    return <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold bg-slate-500/20 text-slate-400 border border-slate-500/30">{t("promotions.status_expired")}</span>;
  };

  // ── render ───────────────────────────────────────────────────────────────────

  if (!user) return null;

  return (
    <PageShell>
      <PageHeader
        title={t("promotions.title")}
        subtitle={t("promotions.subtitle")}
        user={user}
        onLogout={handleLogout}
      />

      {/* Header */}
      <div className="flex items-center justify-end gap-4 flex-wrap">
        <button
          onClick={openCreate}
          className="flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white transition-all shadow-md shadow-indigo-500/25"
        >
          <span className="text-base leading-none">＋</span>
          {t("promotions.new_btn")}
        </button>
      </div>

      {/* Error global */}
      {error && (
        <div className="rounded-xl border border-red-800/40 bg-red-950/30 px-4 py-3 text-sm text-red-400">
          {error}
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className={`rounded-2xl border ${card} p-10 text-center ${muted} text-sm`}>
          {t("promotions.loading")}
        </div>
      )}

      {/* Empty */}
      {!loading && !error && promotions.length === 0 && (
        <div className={`rounded-2xl border ${card} p-12 text-center`}>
          <div className="text-5xl mb-4">🏷️</div>
          <p className={`font-semibold ${text}`}>{t("promotions.empty_title")}</p>
          <p className={`text-sm mt-1 ${muted}`}>{t("promotions.empty_hint")}</p>
          <button onClick={openCreate} className="mt-5 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-5 py-2.5 text-sm font-semibold text-white transition-all">
            {t("promotions.create_btn")}
          </button>
        </div>
      )}

      {/* Table */}
      {!loading && !error && promotions.length > 0 && (
        <div className={`rounded-2xl border ${card} overflow-hidden`}>
          <table className="w-full text-sm">
            <thead className={`border-b ${divider} ${isLight ? "bg-slate-50" : "bg-slate-800/50"}`}>
              <tr>
                <th className={`px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider ${muted}`}>{t("promotions.col_name")}</th>
                <th className={`px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider ${muted} hidden sm:table-cell`}>{t("promotions.col_discount")}</th>
                <th className={`px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider ${muted} hidden md:table-cell`}>{t("promotions.col_applies_to")}</th>
                <th className={`px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider ${muted} hidden lg:table-cell`}>{t("promotions.col_dates")}</th>
                <th className={`px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider ${muted}`}>{t("promotions.col_status")}</th>
                <th className={`px-4 py-3`} />
              </tr>
            </thead>
            <tbody>
              {promotions.map((p, i) => (
                <tr key={p.id} style={{ animationDelay: `${Math.min(i, 10) * 35}ms` }} className={`anim-list-item border-b last:border-0 ${divider} ${rowHover} transition-colors`}>
                  <td className={`px-4 py-3.5 font-medium ${text}`}>
                    {p.name}
                    <div className={`sm:hidden text-xs mt-0.5 ${muted}`}>{fmtDiscount(p)}</div>
                    <div className={`md:hidden text-xs mt-0.5 ${muted}`}>{appliesTo(p)}</div>
                  </td>
                  <td className={`px-4 py-3.5 hidden sm:table-cell`}>
                    <span className="font-bold text-emerald-500">{fmtDiscount(p)}</span>
                  </td>
                  <td className={`px-4 py-3.5 hidden md:table-cell ${muted}`}>
                    {appliesTo(p)}
                  </td>
                  <td className={`px-4 py-3.5 hidden lg:table-cell text-xs ${muted}`}>
                    {fmtDate(p.startDate)} → {fmtDate(p.endDate)}
                  </td>
                  <td className="px-4 py-3.5">
                    <button onClick={() => toggleActive(p)} className="focus:outline-none">
                      {statusBadge(p)}
                    </button>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-1 justify-end">
                      <button
                        onClick={() => openEdit(p)}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${isLight ? "text-slate-600 hover:bg-slate-100" : "text-slate-300 hover:bg-slate-700"}`}
                      >
                        {t("promotions.edit")}
                      </button>
                      <button
                        onClick={() => handleDelete(p)}
                        className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-400 hover:bg-red-950/30 transition-colors"
                      >
                        {t("promotions.delete")}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Create/Edit Modal ── */}
      {modalOpen && (
        <div className="anim-overlay fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm sm:p-4" onClick={closeModal}>
          <div
            className={`anim-sheet w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border overflow-hidden shadow-2xl ${card}`}
            style={{ maxHeight: "92dvh", overflowY: "auto" }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal header */}
            <div className={`flex items-center justify-between px-5 py-4 border-b ${divider}`}>
              <h2 className={`text-base font-bold ${text}`}>{editing ? t("promotions.edit_title") : t("promotions.new_title")}</h2>
              <button onClick={closeModal} className={`rounded-lg p-1.5 transition-colors ${isLight ? "text-slate-400 hover:bg-slate-100" : "text-slate-400 hover:bg-slate-700"}`}>
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Form */}
            <div className="px-5 py-5 space-y-4">
              {formError && (
                <div className="rounded-xl border border-red-800/40 bg-red-950/30 px-4 py-3 text-sm text-red-400">
                  {formError}
                </div>
              )}

              {/* Nombre */}
              <div>
                <label className={labelCls}>{t("promotions.name_label")}</label>
                <input
                  className={inputCls}
                  placeholder={t("promotions.name_placeholder")}
                  value={form.name}
                  onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))}
                />
              </div>

              {/* Tipo de descuento */}
              <div>
                <label className={labelCls}>{t("promotions.discount_type_label")}</label>
                <div className="flex gap-2">
                  {(["PERCENTAGE", "FIXED"] as const).map((type) => (
                    <button
                      key={type}
                      onClick={() => setForm(f => ({ ...f, discountType: type }))}
                      className={`flex-1 rounded-xl border py-2.5 text-sm font-semibold transition-all ${
                        form.discountType === type
                          ? "border-indigo-500 bg-indigo-600 text-white"
                          : isLight
                            ? "border-slate-200 text-slate-600 hover:bg-slate-50"
                            : "border-slate-700 text-slate-400 hover:bg-slate-800"
                      }`}
                    >
                      {type === "PERCENTAGE" ? t("promotions.discount_percentage") : t("promotions.discount_fixed")}
                    </button>
                  ))}
                </div>
              </div>

              {/* Valor */}
              <div>
                <label className={labelCls}>
                  {form.discountType === "PERCENTAGE" ? t("promotions.percentage_value_label") : t("promotions.fixed_value_label")}
                </label>
                <div className="relative">
                  <span className={`absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold ${muted}`}>
                    {form.discountType === "PERCENTAGE" ? "%" : "$"}
                  </span>
                  <input
                    type="number"
                    min="1"
                    max={form.discountType === "PERCENTAGE" ? "100" : undefined}
                    step={form.discountType === "PERCENTAGE" ? "1" : "100"}
                    className={inputCls + " pl-8"}
                    value={form.discountValue}
                    onChange={(e) => setForm(f => ({ ...f, discountValue: Number(e.target.value) }))}
                  />
                </div>
              </div>

              {/* Aplica a */}
              <div>
                <label className={labelCls}>{t("promotions.applies_to_label")}</label>
                <div className={`grid grid-cols-3 gap-1 rounded-xl p-1 ${isLight ? "bg-slate-100" : "bg-slate-800"}`}>
                  {(["ALL", "PRODUCTS", "CATEGORIES"] as const).map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => { setScope(sc); setPickerQuery(""); }}
                      className={`rounded-lg px-2 py-2 text-xs sm:text-sm font-semibold transition-all ${
                        scope === sc
                          ? "bg-indigo-600 text-white shadow"
                          : isLight ? "text-slate-600 hover:bg-white" : "text-slate-300 hover:bg-slate-700"
                      }`}
                    >
                      {sc === "ALL" ? t("promotions.scope_all") : sc === "PRODUCTS" ? t("promotions.scope_products") : t("promotions.scope_categories")}
                    </button>
                  ))}
                </div>

                {scope === "ALL" ? (
                  <p className={`mt-2 text-xs ${muted}`}>{t("promotions.scope_all_hint")}</p>
                ) : (
                  <div key={scope} className={`mt-2 rounded-xl border animate-fade-in ${isLight ? "border-slate-200" : "border-slate-700"}`}>
                    <div className={`flex items-center gap-2 border-b px-3 py-2 ${divider}`}>
                      <input
                        className={`flex-1 min-w-0 bg-transparent text-sm outline-none ${text}`}
                        placeholder={scope === "PRODUCTS" ? t("promotions.search_products") : t("promotions.search_categories")}
                        value={pickerQuery}
                        onChange={(e) => setPickerQuery(e.target.value)}
                      />
                      <span className="shrink-0 rounded-full bg-indigo-500/15 px-2 py-0.5 text-xs font-bold text-indigo-400 tabular-nums">
                        {selectedIds.length}
                      </span>
                    </div>
                    <div className="max-h-56 overflow-y-auto py-1">
                      {pickerItems.length === 0 ? (
                        <p className={`px-3 py-4 text-center text-xs ${muted}`}>{t("promotions.picker_empty")}</p>
                      ) : pickerItems.map((x) => {
                        const on = selectedIds.includes(x.id);
                        return (
                          <button
                            key={x.id}
                            type="button"
                            onClick={() => togglePick(x.id)}
                            className={`flex w-full items-center gap-3 px-3 py-2 text-left text-sm transition-colors ${on ? (isLight ? "bg-indigo-50" : "bg-indigo-500/10") : rowHover}`}
                          >
                            <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-all ${on ? "border-indigo-500 bg-indigo-600 text-white" : isLight ? "border-slate-300" : "border-slate-600"}`}>
                              {on && (
                                <svg className="h-3 w-3 animate-pop" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3.5}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                </svg>
                              )}
                            </span>
                            <span className={`truncate ${text}`}>{x.name}</span>
                          </button>
                        );
                      })}
                    </div>
                    {pickerItems.length > 0 && (
                      <div className={`flex justify-between gap-2 border-t px-3 py-2 text-xs ${divider}`}>
                        <button type="button" onClick={() => pickAllVisible(true)} className="font-semibold text-indigo-400 hover:underline">{t("promotions.select_all")}</button>
                        <button type="button" onClick={() => pickAllVisible(false)} className={`font-semibold hover:underline ${muted}`}>{t("promotions.select_none")}</button>
                      </div>
                    )}
                  </div>
                )}
                <p className={`mt-2 text-xs ${muted}`}>💡 {t("promotions.total_hint")}</p>
              </div>

              {/* Fechas */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>{t("promotions.from_label")}</label>
                  <input
                    type="date"
                    className={inputCls}
                    value={form.startDate}
                    onChange={(e) => setForm(f => ({ ...f, startDate: e.target.value }))}
                  />
                </div>
                <div>
                  <label className={labelCls}>{t("promotions.to_label")}</label>
                  <input
                    type="date"
                    className={inputCls}
                    value={form.endDate}
                    onChange={(e) => setForm(f => ({ ...f, endDate: e.target.value }))}
                  />
                </div>
              </div>

              {/* Activa */}
              <div className="flex items-center justify-between">
                <div>
                  <p className={`text-sm font-medium ${text}`}>{t("promotions.active_label")}</p>
                  <p className={`text-xs ${muted}`}>{t("promotions.active_hint")}</p>
                </div>
                <button
                  onClick={() => setForm(f => ({ ...f, isActive: !f.isActive }))}
                  className={`relative w-11 h-6 rounded-full transition-colors ${form.isActive ? "bg-indigo-600" : isLight ? "bg-slate-200" : "bg-slate-700"}`}
                >
                  <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${form.isActive ? "translate-x-5" : ""}`} />
                </button>
              </div>
            </div>

            {/* Footer */}
            <div className={`flex gap-3 px-5 py-4 border-t ${divider}`}>
              <button onClick={closeModal} className={`flex-1 rounded-xl border py-2.5 text-sm font-semibold transition-all ${isLight ? "border-slate-200 text-slate-700 hover:bg-slate-50" : "border-slate-700 text-slate-300 hover:bg-slate-800"}`}>
                {t("common.cancel")}
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex-1 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 py-2.5 text-sm font-semibold text-white transition-all"
              >
                {saving ? t("common.saving") : editing ? t("promotions.save_changes") : t("promotions.create_btn")}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmDelete && !!deleting}
        title={t("promotions.delete_confirm_title", { name: deleting?.name ?? "" })}
        message={t("promotions.delete_confirm_msg")}
        confirmText={t("promotions.delete")}
        danger
        onConfirm={confirmDoDelete}
        onClose={() => setConfirmDelete(false)}
      />
    </PageShell>
  );
}
