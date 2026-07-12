"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "@/context/LanguageContext";

import { Card } from "@/components/ui/Card";
import { PageShell } from "@/components/layout/PageShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { ImagePicker } from "@/components/ui/ImagePicker";
import { ManageSectionsModal } from "@/components/modals/ManageSectionsModal";
import { resolveMediaUrl } from "@/lib/media";
import { notify } from "@/lib/notify";
import Swal from "sweetalert2";
import withReactContent from "sweetalert2-react-content";

import {
  listCategories, createCategory, updateCategory, deleteCategory,
  listSuperCategories, createSuperCategory, updateSuperCategory, deleteSuperCategory,
  listProducts, getMyBusiness,
  type Category, type SuperCategory,
} from "@/lib/api";
import { SortableList } from "@/components/ui/SortableList";
import { FlavorsManager } from "@/components/links/FlavorsManager";
import type { BusinessType } from "@/lib/businessType";

const MySwal = withReactContent(Swal);

type StoredUser = { name: string; email: string; role?: string };
type NewType = "normal" | "super";

export default function CategoriesPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-950" />}>
      <CategoriesPageInner />
    </Suspense>
  );
}

function CategoriesPageInner() {
  const router = useRouter();
  const { t } = useTranslation();
  const [user, setUser] = useState<StoredUser | null>(null);
  const [loading, setLoading] = useState(false);

  // Tab activa: categorías o sabores. Lee ?tab= para soportar el redirect del
  // antiguo /dashboard/settings/flavors.
  const searchParams = useSearchParams();
  const initialTab = (searchParams?.get("tab") === "sabores" ? "sabores" : "categorias") as "categorias" | "sabores";
  const [activeTab, setActiveTab] = useState<"categorias" | "sabores">(initialTab);
  const [businessType, setBusinessType] = useState<BusinessType>("GASTRO");

  // Data
  const [superCategories, setSuperCategories] = useState<SuperCategory[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [catProductCount, setCatProductCount] = useState<Record<number, number>>({});

  // Create form
  const [newType, setNewType] = useState<NewType>("normal");
  const [newName, setNewName] = useState("");
  const [newSortOrder, setNewSortOrder] = useState("1");
  const [newImageUrl, setNewImageUrl] = useState("");
  const [newSuperCategoryId, setNewSuperCategoryId] = useState<string>("");
  const [view, setView] = useState<"create" | "list">("create");

  // Edit category panel
  const [editingCatId, setEditingCatId] = useState<number | null>(null);
  const [editCatName, setEditCatName] = useState("");
  const [editCatSortOrder, setEditCatSortOrder] = useState("1");
  const [editCatImageUrl, setEditCatImageUrl] = useState("");
  const [editCatSuperCategoryId, setEditCatSuperCategoryId] = useState<string>("");

  // Quick move
  const [movingCatId, setMovingCatId] = useState<number | null>(null);

  // Edit super category panel
  const [editingSuperCatId, setEditingSuperCatId] = useState<number | null>(null);
  const [editSuperCatName, setEditSuperCatName] = useState("");
  const [editSuperCatSortOrder, setEditSuperCatSortOrder] = useState("1");

  // Sections modal
  const [sectionsModalOpen, setSectionsModalOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem("nuvio_user");
    if (!raw) return router.replace("/login");
    try {
      const u = JSON.parse(raw);
      setUser({ name: u.name, email: u.email, role: u.role });
      if (u?.role === "SUPERADMIN") router.replace("/admin");
    } catch { router.replace("/login"); }
  }, [router]);

  const handleLogout = () => {
    ["nuvio_user","nuvio_token","nuvio_business_slug","nuvio_business_id","nuvio_business_name","nuvio_business_logo","nuvio_ai_chat"].forEach(k => localStorage.removeItem(k));
    sessionStorage.removeItem("nuvio_payment_alert_shown");
    router.replace("/login");
  };

  async function refresh() {
    try {
      setLoading(true);
      const [superData, catData, prodData] = await Promise.all([
        listSuperCategories(),
        listCategories(),
        listProducts(),
      ]);
      setSuperCategories(superData.superCategories ?? []);
      setCategories(catData.categories ?? []);
      const map: Record<number, number> = {};
      (prodData.products ?? []).forEach((p: any) => {
        if (p.categoryId != null) map[p.categoryId] = (map[p.categoryId] ?? 0) + 1;
      });
      setCatProductCount(map);
    } catch (e: any) {
      notify.error(e?.message || "No se pudieron cargar las categorías");
    } finally { setLoading(false); }
  }

  useEffect(() => { if (user) refresh(); }, [user]);

  // Cargar rubro para mostrar el tab "Sabores" sólo cuando aplica
  useEffect(() => {
    if (!user) return;
    getMyBusiness()
      .then((b) => { if (b?.businessType) setBusinessType(b.businessType as BusinessType); })
      .catch(() => {});
  }, [user]);

  // ── Create ────────────────────────────────────────────────────────────────
  async function onCreate() {
    const name = newName.trim();
    if (!name) return notify.error("El nombre no puede estar vacío.");
    const sortOrder = Number(newSortOrder);
    if (Number.isNaN(sortOrder)) return notify.error("El orden debe ser un número.");

    try {
      setLoading(true);
      if (newType === "super") {
        await createSuperCategory({ name, sortOrder });
        notify.success(t("categories.top_created_success"));
      } else {
        await createCategory({
          name, sortOrder,
          imageUrl: newImageUrl.trim() || null,
          superCategoryId: newSuperCategoryId ? Number(newSuperCategoryId) : null,
        } as any);
        notify.success(t("categories.created_success"));
      }
      setNewName(""); setNewSortOrder("1"); setNewImageUrl(""); setNewSuperCategoryId("");
      await refresh();
    } catch (e: any) {
      notify.error(e?.message || t("categories.create_error"));
    } finally { setLoading(false); }
  }

  // ── Edit category ─────────────────────────────────────────────────────────
  async function startCatEdit(cat: Category) {
    if (cat.isActive) {
      const res = await MySwal.fire({
        title: "¿Desactivar mientras editás?",
        icon: "question", showCancelButton: true,
        confirmButtonText: "Desactivar y editar", cancelButtonText: "Editar sin desactivar",
        confirmButtonColor: "#6366f1",
      });
      if (res.isConfirmed) {
        try { await updateCategory(cat.id, { isActive: false }); setCategories(p => p.map(c => c.id === cat.id ? {...c, isActive: false} : c)); }
        catch { notify.error("No se pudo desactivar la categoría"); }
      }
    }
    setEditingCatId(cat.id);
    setEditCatName(cat.name);
    setEditCatSortOrder(String(cat.sortOrder ?? 1));
    setEditCatImageUrl(cat.imageUrl ?? "");
    setEditCatSuperCategoryId(cat.superCategoryId ? String(cat.superCategoryId) : "");
    setEditingSuperCatId(null);
  }

  async function saveCatEdit() {
    if (!editingCatId) return;
    const name = editCatName.trim();
    if (!name) return notify.error("El nombre no puede quedar vacío.");
    const sortOrder = Number(editCatSortOrder);
    if (Number.isNaN(sortOrder)) return notify.error("El orden debe ser un número.");
    try {
      setLoading(true);
      const updated = await updateCategory(editingCatId, {
        name, sortOrder,
        imageUrl: editCatImageUrl.trim() || null,
        superCategoryId: editCatSuperCategoryId ? Number(editCatSuperCategoryId) : null,
      } as any);
      setCategories(p => p.map(c => c.id === editingCatId ? updated : c));
      notify.success(t("categories.updated_success"));
      setEditingCatId(null);
    } catch (e: any) { notify.error(e?.message || "Error actualizando."); }
    finally { setLoading(false); }
  }

  // ── Edit super category ───────────────────────────────────────────────────
  function startSuperCatEdit(sc: SuperCategory) {
    setEditingSuperCatId(sc.id);
    setEditSuperCatName(sc.name);
    setEditSuperCatSortOrder(String(sc.sortOrder ?? 1));
    setEditingCatId(null);
  }

  async function saveSuperCatEdit() {
    if (!editingSuperCatId) return;
    const name = editSuperCatName.trim();
    if (!name) return notify.error("El nombre no puede quedar vacío.");
    try {
      setLoading(true);
      const updated = await updateSuperCategory(editingSuperCatId, { name, sortOrder: Number(editSuperCatSortOrder) });
      setSuperCategories(p => p.map(sc => sc.id === editingSuperCatId ? updated : sc));
      notify.success(t("categories.top_updated_success"));
      setEditingSuperCatId(null);
    } catch (e: any) { notify.error(e?.message || "Error actualizando."); }
    finally { setLoading(false); }
  }

  // ── Quick move to super category ─────────────────────────────────────────
  async function quickMoveCat(cat: Category, superCategoryId: string) {
    try {
      const updated = await updateCategory(cat.id, {
        superCategoryId: superCategoryId ? Number(superCategoryId) : null,
      } as any);
      setCategories(p => p.map(c => c.id === cat.id ? updated : c));
      notify.success(t("categories.moved_success"));
    } catch (e: any) {
      notify.error(e?.message || t("categories.move_error"));
    } finally {
      setMovingCatId(null);
    }
  }

  // ── Reorder ───────────────────────────────────────────────────────────────
  async function persistSuperCatOrder(next: SuperCategory[]) {
    const normalized = next.map((sc, idx) => ({ ...sc, sortOrder: idx + 1 }));
    setSuperCategories(prev => prev.map(sc => {
      const found = normalized.find(x => x.id === sc.id);
      return found ? { ...sc, sortOrder: found.sortOrder } : sc;
    }));
    const changed = normalized.filter(sc => {
      const old = superCategories.find(x => x.id === sc.id);
      return (old?.sortOrder ?? 0) !== sc.sortOrder;
    });
    if (changed.length === 0) return;
    try {
      await Promise.all(changed.map(sc => updateSuperCategory(sc.id, { sortOrder: sc.sortOrder })));
      notify.success("Orden actualizado ✅");
    } catch (e: any) { notify.error(e?.message || "Error al guardar el orden"); }
  }

  async function persistCatOrder(next: Category[]) {
    const normalized = next.map((c, idx) => ({ ...c, sortOrder: idx + 1 }));
    setCategories(prev => prev.map(c => {
      const found = normalized.find(x => x.id === c.id);
      return found ? { ...c, sortOrder: found.sortOrder } : c;
    }));
    const changed = normalized.filter(c => {
      const old = categories.find(x => x.id === c.id);
      return (old?.sortOrder ?? 0) !== c.sortOrder;
    });
    if (changed.length === 0) return;
    try {
      await Promise.all(changed.map(c => updateCategory(c.id, { sortOrder: c.sortOrder } as any)));
      notify.success("Orden actualizado ✅");
    } catch (e: any) { notify.error(e?.message || "Error al guardar el orden"); }
  }

  // ── Toggle / Delete ───────────────────────────────────────────────────────
  async function toggleCat(cat: Category) {
    try {
      const updated = await updateCategory(cat.id, { isActive: !cat.isActive });
      setCategories(p => p.map(c => c.id === cat.id ? updated : c));
      notify.success("Actualizado ✅");
    } catch (e: any) { notify.error(e?.message || "Error"); }
  }

  async function toggleSuperCat(sc: SuperCategory) {
    try {
      const updated = await updateSuperCategory(sc.id, { isActive: !sc.isActive });
      setSuperCategories(p => p.map(s => s.id === sc.id ? updated : s));
      notify.success("Actualizado ✅");
    } catch (e: any) { notify.error(e?.message || "Error"); }
  }

  async function onDeleteCat(cat: Category) {
    const count = catProductCount[cat.id] ?? 0;
    const result = await MySwal.fire({
      title: "¿Eliminar categoría?",
      html: count > 0 ? `Tiene <b>${count}</b> productos que quedarán <b>sin categoría</b>.` : "Se eliminará permanentemente.",
      icon: "warning", showCancelButton: true,
      confirmButtonText: "Sí, eliminar", cancelButtonText: "Cancelar",
    });
    if (!result.isConfirmed) return;
    try {
      await deleteCategory(cat.id);
      setCategories(p => p.filter(c => c.id !== cat.id));
      notify.success(t("categories.deleted_success"));
    } catch (e: any) { notify.error(e?.message || "Error eliminando"); }
  }

  async function onDeleteSuperCat(sc: SuperCategory) {
    const assignedCount = categories.filter(c => c.superCategoryId === sc.id).length;
    const result = await MySwal.fire({
      title: "¿Eliminar categoría superior?",
      html: assignedCount > 0
        ? `Tiene <b>${assignedCount}</b> categorías asignadas que quedarán <b>sin categoría superior</b>.`
        : "Se eliminará permanentemente.",
      icon: "warning", showCancelButton: true,
      confirmButtonText: "Sí, eliminar", cancelButtonText: "Cancelar",
    });
    if (!result.isConfirmed) return;
    try {
      await deleteSuperCategory(sc.id);
      setSuperCategories(p => p.filter(s => s.id !== sc.id));
      setCategories(p => p.map(c => c.superCategoryId === sc.id ? { ...c, superCategoryId: null } : c));
      notify.success(t("categories.top_deleted_success"));
    } catch (e: any) { notify.error(e?.message || "Error eliminando"); }
  }

  const activeSuperCats = useMemo(() => superCategories.filter(s => s.isActive).sort((a,b) => a.sortOrder - b.sortOrder), [superCategories]);
  const inactiveSuperCats = useMemo(() => superCategories.filter(s => !s.isActive), [superCategories]);
  const activeCats = useMemo(() => categories.filter(c => c.isActive).sort((a,b) => (a.sortOrder??0)-(b.sortOrder??0)), [categories]);
  const inactiveCats = useMemo(() => categories.filter(c => !c.isActive), [categories]);

  if (!user) return null;

  return (
    <PageShell>
      <PageHeader
        title={t("categories.title")}
        subtitle={t("categories.subtitle")}
        user={user}
        onLogout={handleLogout}
      />

      <main className="space-y-6">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/dashboard" className="inline-flex items-center gap-2 rounded-xl border border-slate-700/60 bg-slate-900/60 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 transition-all">
            {t("common.back_dashboard")}
          </Link>
          <button onClick={refresh} disabled={loading} className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-sm text-slate-200 hover:bg-slate-800 disabled:opacity-60">
            {loading ? "Cargando..." : "↺ Refrescar"}
          </button>
        </div>

        {/* Tabs Categorías | Sabores (Sabores siempre visible — el rubro no lo bloquea, igual que las categorías) */}
        <div className="flex rounded-xl border border-slate-700 bg-slate-800/60 p-1 gap-1 self-start w-fit">
          <button
            onClick={() => setActiveTab("categorias")}
            className={`rounded-lg px-4 py-1.5 text-sm font-medium transition-all ${
              activeTab === "categorias"
                ? "bg-indigo-600 text-white shadow"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            {t("categories.tab_categories")}
          </button>
          <button
            onClick={() => setActiveTab("sabores")}
            className={`rounded-lg px-4 py-1.5 text-sm font-medium transition-all ${
              activeTab === "sabores"
                ? "bg-violet-600 text-white shadow"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            {t("categories.tab_flavors")} {businessType !== "HELADERIA" && <span className="text-[10px] opacity-60">(opc)</span>}
          </button>
        </div>

        {activeTab === "sabores" ? (
          <FlavorsManager />
        ) : (<>

        {/* Stats */}
        <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
          {[
            { label: t("categories.stat_top"), value: superCategories.length, color: "text-indigo-400" },
            { label: t("categories.stat_active"), value: activeCats.length, color: "text-emerald-400" },
            { label: t("categories.stat_inactive"), value: inactiveCats.length, color: "text-amber-400" },
            { label: t("categories.stat_products"), value: Object.values(catProductCount).reduce((a,b)=>a+b,0), color: "text-slate-300" },
          ].map(s => (
            <Card key={s.label}>
              <div className="text-xs text-slate-400">{s.label}</div>
              <div className={`text-2xl font-bold mt-0.5 ${s.color}`}>{s.value}</div>
            </Card>
          ))}
        </div>

        {/* View tabs */}
        <div className="flex gap-2">
          <button onClick={() => setView("create")} className={`rounded-xl px-4 py-2 text-sm font-medium transition-colors ${view === "create" ? "bg-indigo-600 text-white" : "border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"}`}>
            {t("categories.new_btn")}
          </button>
          <button onClick={() => setView("list")} className={`rounded-xl px-4 py-2 text-sm font-medium transition-colors ${view === "list" ? "bg-indigo-600 text-white" : "border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"}`}>
            📋 Ver lista ({superCategories.length + categories.length})
          </button>
        </div>

        {/* ── CREATE FORM ── */}
        {view === "create" && (
          <Card>
            <h3 className="text-sm font-semibold text-slate-200 mb-4">{t("categories.new_title")}</h3>

            {/* Tipo */}
            <div className="grid grid-cols-2 gap-3 mb-5">
              {([
                { value: "normal" as const, icon: "🏷️", title: t("categories.type_normal"), desc: t("categories.type_normal_desc") },
                { value: "super" as const, icon: "📂", title: t("categories.type_top"), desc: t("categories.type_top_desc") },
              ] as const).map(opt => (
                <button
                  key={opt.value}
                  onClick={() => setNewType(opt.value)}
                  className={`rounded-2xl border p-4 text-left transition-all ${newType === opt.value ? "border-indigo-500 bg-indigo-600/10" : "border-slate-700 bg-slate-900/40 hover:border-slate-600"}`}
                >
                  <div className="text-xl mb-1">{opt.icon}</div>
                  <div className="text-sm font-semibold text-slate-100">{opt.title}</div>
                  <div className="text-xs text-slate-400 mt-1 leading-snug">{opt.desc}</div>
                </button>
              ))}
            </div>

            <div className="grid gap-4 md:grid-cols-12">
              <div className="md:col-span-7">
                <label className="block text-xs text-slate-400 mb-1">{t("categories.name_label")}</label>
                <input
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && onCreate()}
                  placeholder={newType === "super" ? t("categories.name_placeholder_top") : t("categories.name_placeholder_normal")}
                  className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2.5 text-sm text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs text-slate-400 mb-1">Orden</label>
                <input
                  type="number" min="1" value={newSortOrder}
                  onChange={e => setNewSortOrder(e.target.value)}
                  className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2.5 text-sm text-white outline-none focus:border-indigo-500"
                />
              </div>

              {newType === "normal" && activeSuperCats.length > 0 && (
                <div className="md:col-span-12">
                  <label className="block text-xs text-slate-400 mb-1">{t("categories.parent_label")}</label>
                  <select
                    value={newSuperCategoryId}
                    onChange={e => setNewSuperCategoryId(e.target.value)}
                    className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2.5 text-sm text-white outline-none focus:border-indigo-500"
                  >
                    <option value="">{t("categories.no_parent")}</option>
                    {activeSuperCats.map(sc => (
                      <option key={sc.id} value={sc.id}>{sc.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {newType === "normal" && (
                <div className="md:col-span-12">
                  <ImagePicker
                    label={t("categories.image_label")}
                    value={newImageUrl}
                    onChange={setNewImageUrl}
                    hint={t("categories.image_hint")}
                  />
                </div>
              )}

              <div className="md:col-span-12">
                <button
                  onClick={onCreate}
                  disabled={loading || !newName.trim()}
                  className="rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-5 py-2.5 text-sm font-semibold text-white transition-colors"
                >
                  {loading ? t("categories.creating") : newType === "super" ? t("categories.create_top_btn") : t("categories.create_btn")}
                </button>
              </div>
            </div>
          </Card>
        )}

        {/* ── LIST ── */}
        {view === "list" && (
          <div className="space-y-6">
            {/* Super categorías */}
            {superCategories.length > 0 && (
              <div>
                <h2 className="text-sm font-bold text-indigo-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  {t("categories.top_section")}
                </h2>
                <SortableList
                  items={[...activeSuperCats, ...inactiveSuperCats]}
                  getId={sc => sc.id}
                  dragGroup="super-categories"
                  onReorder={persistSuperCatOrder}
                  className="space-y-2"
                  renderItem={({ item: sc, draggableProps, handleProps }) => {
                    const assignedCats = categories.filter(c => c.superCategoryId === sc.id);
                    return (
                      <div {...draggableProps} className={`rounded-2xl border transition-colors ${editingSuperCatId === sc.id ? "border-indigo-500/40 bg-slate-900/80" : "border-slate-800 bg-slate-950/40"}`}>
                        <div className="flex items-center gap-3 p-4">
                          <span {...handleProps} className="cursor-grab select-none text-slate-500 hover:text-slate-300 px-1">≡</span>
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg shrink-0 ${sc.isActive ? "bg-indigo-900/40 border border-indigo-700/40" : "bg-slate-800 border border-slate-700"}`}>
                            📂
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-slate-100 text-sm">{sc.name}</span>
                              <span className={`text-xs px-2 py-0.5 rounded-full border ${sc.isActive ? "border-indigo-800 bg-indigo-950/40 text-indigo-300" : "border-slate-700 bg-slate-900 text-slate-400"}`}>
                                {sc.isActive ? t("categories.badge_active") : t("categories.badge_inactive")}
                              </span>
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">
                              Orden: {sc.sortOrder} · {assignedCats.length} categoría{assignedCats.length !== 1 ? "s" : ""} asignada{assignedCats.length !== 1 ? "s" : ""}
                              {assignedCats.length > 0 && <span className="text-slate-400"> — {assignedCats.map(c=>c.name).join(", ")}</span>}
                            </div>
                          </div>
                        </div>
                        {editingSuperCatId === sc.id ? (
                          <div className="px-4 pb-4 space-y-3 border-t border-slate-800/40 pt-3">
                            <div className="grid grid-cols-3 gap-3">
                              <div className="col-span-2">
                                <label className="block text-xs text-slate-400 mb-1">Nombre</label>
                                <input value={editSuperCatName} onChange={e => setEditSuperCatName(e.target.value)}
                                  className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500" />
                              </div>
                              <div>
                                <label className="block text-xs text-slate-400 mb-1">Orden</label>
                                <input type="number" value={editSuperCatSortOrder} onChange={e => setEditSuperCatSortOrder(e.target.value)}
                                  className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500" />
                              </div>
                            </div>
                            <div className="flex gap-2">
                              <button onClick={saveSuperCatEdit} disabled={loading} className="rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-4 py-2 text-sm font-medium text-white">{t("common.save")}</button>
                              <button onClick={() => setEditingSuperCatId(null)} className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-sm text-slate-200 hover:bg-slate-800">{t("common.cancel")}</button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-2 px-4 pb-4 border-t border-slate-800/40 pt-3">
                            <button onClick={() => startSuperCatEdit(sc)} className="h-8 px-3 rounded-xl border border-slate-700 bg-slate-900/60 text-xs text-slate-200 hover:bg-slate-800 transition-all">{t("common.edit")}</button>
                            <button onClick={() => toggleSuperCat(sc)} className={`h-8 px-3 rounded-xl border text-xs transition-all ${sc.isActive ? "border-amber-800/60 bg-amber-950/30 text-amber-300 hover:bg-amber-950/60" : "border-emerald-800/60 bg-emerald-950/30 text-emerald-300 hover:bg-emerald-950/60"}`}>
                              {sc.isActive ? t("common.deactivate") : t("common.activate")}
                            </button>
                            <button onClick={() => onDeleteSuperCat(sc)} className="h-8 px-3 rounded-xl border border-red-800/60 bg-red-950/30 text-xs text-red-300 hover:bg-red-950/60 transition-all ml-auto">{t("common.delete")}</button>
                          </div>
                        )}
                      </div>
                    );
                  }}
                />
              </div>
            )}

            {/* Categorías normales */}
            <div>
              <h2 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                {t("categories.section_title", { count: categories.length })}
              </h2>

              {categories.length === 0 ? (
                <Card><p className="text-sm text-slate-400">{t("categories.none")}</p></Card>
              ) : (
                <SortableList
                  items={[...activeCats, ...inactiveCats]}
                  getId={cat => cat.id}
                  dragGroup="categories"
                  onReorder={persistCatOrder}
                  className="space-y-2"
                  renderItem={({ item: cat, draggableProps, handleProps }) => {
                    const imgSrc = cat.imageUrl ? resolveMediaUrl(cat.imageUrl) : null;
                    const superCat = superCategories.find(sc => sc.id === cat.superCategoryId);
                    const prodCount = catProductCount[cat.id] ?? 0;
                    const isEditing = editingCatId === cat.id;
                    return (
                      <div {...draggableProps} className={`rounded-2xl border transition-colors ${isEditing ? "border-indigo-500/40 bg-slate-900/80" : "border-slate-800 bg-slate-950/40"}`}>
                        <div className="flex items-center gap-3 p-4">
                          <span {...handleProps} className="cursor-grab select-none text-slate-500 hover:text-slate-300 px-1">≡</span>
                          {imgSrc ? (
                            <img src={imgSrc} alt={cat.name} className="h-12 w-12 rounded-xl object-cover border border-slate-800 shrink-0" />
                          ) : (
                            <div className="h-12 w-12 rounded-xl border border-slate-800 bg-slate-900/40 shrink-0 flex items-center justify-center text-xl">🏷️</div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-slate-100 text-sm">{cat.name}</span>
                              <span className={`text-xs px-2 py-0.5 rounded-full border ${cat.isActive ? "border-emerald-800 bg-emerald-950/40 text-emerald-300" : "border-slate-700 bg-slate-900 text-slate-400"}`}>
                                {cat.isActive ? t("categories.badge_active") : t("categories.badge_inactive")}
                              </span>
                              {superCat && (
                                <span className="text-xs px-2 py-0.5 rounded-full border border-indigo-800/50 bg-indigo-900/20 text-indigo-400">
                                  📂 {superCat.name}
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">
                              Orden: {cat.sortOrder ?? 1} · ID: {cat.id}
                              {prodCount > 0 && <span className="text-amber-400 ml-2 font-medium">{prodCount} productos</span>}
                            </div>
                          </div>
                        </div>

                        {isEditing ? (
                          <div className="px-4 pb-4 space-y-3 border-t border-slate-800/40 pt-3">
                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                              <div className="sm:col-span-6">
                                <label className="block text-xs text-slate-400 mb-1">Nombre</label>
                                <input value={editCatName} onChange={e => setEditCatName(e.target.value)}
                                  className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500" />
                              </div>
                              <div className="sm:col-span-2">
                                <label className="block text-xs text-slate-400 mb-1">Orden</label>
                                <input type="number" value={editCatSortOrder} onChange={e => setEditCatSortOrder(e.target.value)}
                                  className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500" />
                              </div>
                              <div className="sm:col-span-12">
                                <label className="block text-xs text-slate-400 mb-1">Categoría superior</label>
                                <select value={editCatSuperCategoryId} onChange={e => setEditCatSuperCategoryId(e.target.value)}
                                  className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500">
                                  <option value="">{t("categories.no_parent")}</option>
                                  {activeSuperCats.map(sc => <option key={sc.id} value={sc.id}>{sc.name}</option>)}
                                </select>
                              </div>
                              <div className="sm:col-span-12">
                                <ImagePicker label="Imagen" value={editCatImageUrl} onChange={setEditCatImageUrl} hint="Recomendado: 400×400px, cuadrado." />
                              </div>
                            </div>
                            <div className="flex gap-2">
                              <button onClick={saveCatEdit} disabled={loading} className="rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-4 py-2 text-sm font-medium text-white">{t("common.save")}</button>
                              <button onClick={() => setEditingCatId(null)} className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-sm text-slate-200 hover:bg-slate-800">{t("common.cancel")}</button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-2 px-4 pb-4 border-t border-slate-800/40 pt-3">
                            <button onClick={() => startCatEdit(cat)} className="h-8 px-3 rounded-xl border border-slate-700 bg-slate-900/60 text-xs text-slate-200 hover:bg-slate-800 transition-all">{t("common.edit")}</button>
                            <button onClick={() => { setSelectedCategory(cat); setSectionsModalOpen(true); }} className="h-8 px-3 rounded-xl border border-blue-800/60 bg-blue-950/30 text-xs text-blue-300 hover:bg-blue-950/60 transition-all">{t("categories.subcategories_btn")}</button>
                            {superCategories.length > 0 && (
                              movingCatId === cat.id ? (
                                <select
                                  autoFocus
                                  defaultValue={cat.superCategoryId ? String(cat.superCategoryId) : ""}
                                  onChange={e => quickMoveCat(cat, e.target.value)}
                                  onBlur={() => setMovingCatId(null)}
                                  className="h-8 rounded-xl bg-slate-800 border border-indigo-600 px-2 text-xs text-white outline-none"
                                >
                                  <option value="">{t("categories.no_parent")}</option>
                                  {superCategories.map(sc => (
                                    <option key={sc.id} value={sc.id}>{sc.name}</option>
                                  ))}
                                </select>
                              ) : (
                                <button onClick={() => setMovingCatId(cat.id)} className="h-8 px-3 rounded-xl border border-indigo-800/60 bg-indigo-950/30 text-xs text-indigo-300 hover:bg-indigo-950/60 transition-all">
                                  {t("categories.move_btn")}
                                </button>
                              )
                            )}
                            <button onClick={() => toggleCat(cat)} className={`h-8 px-3 rounded-xl border text-xs transition-all ${cat.isActive ? "border-amber-800/60 bg-amber-950/30 text-amber-300 hover:bg-amber-950/60" : "border-emerald-800/60 bg-emerald-950/30 text-emerald-300 hover:bg-emerald-950/60"}`}>
                              {cat.isActive ? t("common.deactivate") : t("common.activate")}
                            </button>
                            <button onClick={() => onDeleteCat(cat)} className="h-8 px-3 rounded-xl border border-red-800/60 bg-red-950/30 text-xs text-red-300 hover:bg-red-950/60 transition-all ml-auto">{t("common.delete")}</button>
                          </div>
                        )}
                      </div>
                    );
                  }}
                />
              )}
            </div>
          </div>
        )}
        </>)}
      </main>

      {sectionsModalOpen && selectedCategory && (
        <ManageSectionsModal
          categoryId={selectedCategory.id}
          categoryName={selectedCategory.name}
          isOpen={sectionsModalOpen}
          onClose={() => { setSectionsModalOpen(false); setSelectedCategory(null); }}
          allCategories={categories.map(c => ({ id: c.id, name: c.name }))}
        />
      )}
    </PageShell>
  );
}
