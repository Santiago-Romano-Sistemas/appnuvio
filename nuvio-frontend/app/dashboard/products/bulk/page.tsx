"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import { PageShell } from "@/components/layout/PageShell";
import { PageHeader } from "@/components/layout/PageHeader";

import {
  listProductsBulk,
  updateProductsBulk,
  deleteProduct,
  listCategories,
  PLAN_LIMITS,
  type ProductWithCategory,
  type Category,
  type PlanType,
} from "@/lib/api";

import { confirmAction } from "@/lib/confirm";
import { MultiImagePicker } from "@/components/ui/MultiImagePicker";
import { StockField, StockBadge } from "@/components/ui/StockField";
import { parseStock, formatStock } from "@/lib/stock";
import { notify } from "@/lib/notify";

import { resolveMediaUrl } from "@/lib/media";
import { useTheme } from "@/context/ThemeContext";
import { useTranslation } from "@/context/LanguageContext";

type StatusFilter = "ALL" | "ACTIVE" | "INACTIVE";
type SortField = "name" | "price" | "sortOrder";
type SortOrder = "asc" | "desc";

export default function BulkEditorPage() {
  const router = useRouter();
  const { theme } = useTheme();
  const isLight = theme === "light";
  const { t } = useTranslation();

  // Auth
  const [user, setUser] = useState<{ role: string; name: string; email: string } | null>(null);

  // Data
  const [products, setProducts] = useState<ProductWithCategory[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);

  // Filtros
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<number | "">("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [sortField, setSortField] = useState<SortField>("sortOrder");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");

  // Selección múltiple
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  // Modales de acciones masivas
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showPriceModal, setShowPriceModal] = useState(false);
  const [showDeliveryModal, setShowDeliveryModal] = useState(false);
  const [modalValue, setModalValue] = useState("");
  const [roundPrices, setRoundPrices] = useState(false);
  const [roundTo, setRoundTo] = useState<10 | 50 | 100>(10);
  const [modalDeliveryModes, setModalDeliveryModes] = useState<string[]>([]);

  const DELIVERY_MODES = [
    { value: "DELIVERY", label: t("products.delivery_home") },
    { value: "PICKUP", label: t("products.delivery_pickup") },
    { value: "DINE_IN", label: t("products.delivery_dinein") },
  ];

  // Panel lateral (edición individual)
  const [editingProduct, setEditingProduct] = useState<ProductWithCategory | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    price: "",
    cost: "",
    categoryId: "",
    status: "ACTIVE" as "ACTIVE" | "INACTIVE",
    description: "",
    // Fotos del producto: la primera es la portada (imageUrl).
    images: [] as string[],
    sortOrder: "",
    isFeatured: false,
    isAvailable: true,
    // ✨ MÓDULO 6
    deliveryModes: [] as string[],
    isOnSale: false,
    // Stock: vacío = ilimitado.
    stock: "",
  });

  // Auth check
  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem("nuvio_user");
    if (!raw) return router.replace("/login");
    try {
      const u = JSON.parse(raw);
      setUser(u);
      if (u?.role === "SUPERADMIN") router.replace("/admin");
      const expires = u?.planExpiresAt;
      const plan = (expires && new Date(expires) <= new Date() ? "BASICO" : (u?.plan ?? "BASICO")) as PlanType;
      if (!PLAN_LIMITS[plan].hasBulkEditor) router.replace("/dashboard");
    } catch {
      router.replace("/login");
    }
  }, [router]);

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

  // Cargar datos inicial
  useEffect(() => {
    if (!user) return;
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  async function loadData() {
    setLoading(true);
    try {
      const [productsData, categoriesData] = await Promise.all([listProductsBulk(), listCategories()]);
      setProducts(productsData.products);
      setCategories(categoriesData.categories);
    } catch (err: any) {
      notify.error(err.message || t("bulk.load_error"));
    } finally {
      setLoading(false);
    }
  }

  // Productos filtrados
  const filteredProducts = useMemo(() => {
    let result = [...products];

    if (search) {
      const q = search.toLowerCase();
      result = result.filter((p) => p.name.toLowerCase().includes(q));
    }

    if (categoryFilter !== "") {
      result = result.filter((p) => p.categoryId === categoryFilter);
    }

    if (statusFilter !== "ALL") {
      result = result.filter((p) => p.status === statusFilter);
    }

    result.sort((a, b) => {
      let valA: any = (a as any)[sortField];
      let valB: any = (b as any)[sortField];

      if (sortField === "price" || sortField === "sortOrder") {
        valA = Number(valA) || 0;
        valB = Number(valB) || 0;
      }

      if (sortField === "name") {
        valA = String(valA).toLowerCase();
        valB = String(valB).toLowerCase();
      }

      if (valA < valB) return sortOrder === "asc" ? -1 : 1;
      if (valA > valB) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });

    return result;
  }, [products, search, categoryFilter, statusFilter, sortField, sortOrder]);

  const toggleSelect = (id: number) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setSelectedIds(newSet);
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredProducts.length) setSelectedIds(new Set());
    else setSelectedIds(new Set(filteredProducts.map((p) => p.id)));
  };

  const openEditPanel = (product: ProductWithCategory) => {
    setEditingProduct(product);
    setEditForm({
      name: product.name,
      price: String(product.price || ""),
      cost: String((product as any).cost || ""),
      stock: (() => { const st = parseStock((product as any).stock); return st === null ? "" : String(st); })(),
      categoryId: String(product.categoryId ?? ""),
      status: product.status,
      description: product.description || "",
      images: Array.from(
        new Set([product.imageUrl, ...((product as any).images ?? [])].filter((u): u is string => !!u && !!String(u).trim()))
      ),
      sortOrder: String(product.sortOrder ?? ""),
      isFeatured: (product as any).isFeatured ?? false,
      isAvailable: (product as any).isAvailable ?? true,
      // ✨ MÓDULO 6
      deliveryModes: (product as any).deliveryModes ?? [],
      isOnSale: (product as any).isOnSale ?? false,
    });
  };

  const closeEditPanel = () => setEditingProduct(null);

  const handleSaveEdit = async () => {
    if (!editingProduct) return;

    try {
      const updates = [
        {
          id: editingProduct.id,
          name: editForm.name.trim(),
          price: editForm.price ? Number(editForm.price) : null,
          cost: editForm.cost ? Number(editForm.cost) : null,
          stock: editForm.stock.trim() ? Math.max(0, Number(editForm.stock)) : null,
          categoryId: editForm.categoryId ? Number(editForm.categoryId) : null,
          status: editForm.status,
          description: editForm.description.trim() || null,
          imageUrl: editForm.images[0] ?? null,
          images: editForm.images,
          sortOrder: editForm.sortOrder ? Number(editForm.sortOrder) : 0,
          isFeatured: editForm.isFeatured,
          isAvailable: editForm.isAvailable,
          // ✨ MÓDULO 6
          deliveryModes: editForm.deliveryModes,
          isOnSale: editForm.isOnSale,
        },
      ];

      await updateProductsBulk(updates as any);
      notify.success(t("bulk.updated_success"));
      await loadData();
      closeEditPanel();
      setSelectedIds(new Set());
    } catch (err: any) {
      notify.error(err.message || t("bulk.update_error"));
    }
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  if (!user) return null;

  const allSelected = filteredProducts.length > 0 && selectedIds.size === filteredProducts.length;

  const statusBadge = (s: "ACTIVE" | "INACTIVE") =>
    s === "ACTIVE"
      ? isLight
        ? "border-emerald-300 bg-emerald-50 text-emerald-700"
        : "border-emerald-700/40 bg-emerald-500/10 text-emerald-200"
      : isLight
        ? "border-slate-300 bg-slate-100 text-slate-500"
        : "border-slate-700/70 bg-slate-900/60 text-slate-300";

  const chip = (active: boolean) =>
    active
      ? isLight
        ? "border-indigo-300 bg-indigo-50 text-indigo-700"
        : "border-indigo-400/30 bg-indigo-500/10 text-indigo-200"
      : isLight
        ? "border-slate-200 bg-slate-100 text-slate-500"
        : "border-slate-700/70 bg-slate-900/60 text-slate-300";

  // Design tokens (theme-aware)
  const card = isLight
    ? "rounded-2xl border border-slate-200 bg-white shadow-sm"
    : "rounded-2xl border border-slate-800/80 bg-slate-950/50 shadow-[0_0_0_1px_rgba(255,255,255,0.02)]";
  const cardPad = "p-4 md:p-5";
  const label = `block text-[11px] font-medium tracking-wide mb-1 ${isLight ? "text-slate-500" : "text-slate-400"}`;
  const inputBase = isLight
    ? "w-full rounded-xl bg-white border border-slate-200 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 placeholder:text-slate-400 shadow-sm"
    : "w-full rounded-xl bg-slate-900/70 border border-slate-800 px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-indigo-500/70 focus:ring-2 focus:ring-indigo-500/15 placeholder:text-slate-500";
  const selectBase = isLight
    ? "w-full rounded-xl bg-white border border-slate-200 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 shadow-sm"
    : "w-full rounded-xl bg-slate-900/70 border border-slate-800 px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-indigo-500/70 focus:ring-2 focus:ring-indigo-500/15";
  const btn = isLight
    ? "rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 active:scale-[0.99] transition disabled:opacity-60 shadow-sm"
    : "rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 text-sm text-slate-200 hover:bg-slate-800/60 active:scale-[0.99] transition disabled:opacity-60";
  const btnPrimary =
    "rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white active:scale-[0.99] transition disabled:opacity-60";
  const thBase = isLight
    ? "px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500"
    : "px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-300/90";
  const tdBase = isLight ? "px-4 py-4 text-sm text-slate-700" : "px-4 py-4 text-sm text-slate-200";

  return (
    <PageShell>
      <PageHeader
        title={t("bulk.title")}
        subtitle={t("bulk.subtitle")}
        user={user ? { name: user.name, email: user.email } : undefined}
        onLogout={handleLogout}
      />

      <div className="space-y-4">
        {/* Toolbar */}
        <div className={card}>
          <div className={cardPad}>
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div className="flex-1 grid gap-3 lg:grid-cols-12">
                <div className="lg:col-span-6">
                  <label className={label}>{t("bulk.search_label")}</label>
                  <input
                    type="text"
                    placeholder={t("bulk.search_placeholder")}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className={inputBase}
                  />
                </div>

                <div className="lg:col-span-3">
                  <label className={label}>{t("bulk.category_label")}</label>
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value ? Number(e.target.value) : "")}
                    className={selectBase}
                  >
                    <option value="">{t("bulk.all_categories_option")}</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="lg:col-span-3">
                  <label className={label}>{t("bulk.status_label")}</label>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                    className={selectBase}
                  >
                    <option value="ALL">{t("bulk.all_statuses_option")}</option>
                    <option value="ACTIVE">{t("bulk.status_active_option")}</option>
                    <option value="INACTIVE">{t("bulk.status_inactive_option")}</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Link href="/dashboard" className={isLight
                  ? "inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 shadow-sm transition-all"
                  : "inline-flex items-center gap-2 rounded-xl border border-slate-700/60 bg-slate-900/60 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:border-slate-500 hover:text-slate-100 transition-all"
                }>
                  {t("common.back_dashboard")}
                </Link>
                <Link href="/dashboard/products" className={isLight
                  ? "inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 shadow-sm transition-all"
                  : "inline-flex items-center gap-2 rounded-xl border border-slate-700/60 bg-slate-900/60 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:border-slate-500 hover:text-slate-100 transition-all"
                }>
                  {t("bulk.back_products")}
                </Link>

                <button onClick={loadData} disabled={loading} className={btn}>
                  {loading ? t("common.loading") : t("bulk.refresh_btn")}
                </button>
              </div>
            </div>

            {/* Stats row */}
            <div className="mt-4 flex items-center justify-between">
              <div className="text-xs text-slate-400">
                {t("bulk.showing")}{" "}
                <span className="text-slate-100 font-semibold">{filteredProducts.length}</span> /{" "}
                <span className="text-slate-100 font-semibold">{products.length}</span>
              </div>

              <div className={`text-xs px-2.5 py-1 rounded-full border ${chip(selectedIds.size > 0)}`}>
                {t("bulk.selected_label")} <span className="font-semibold">{selectedIds.size}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bulk Actions */}
        {selectedIds.size > 0 && (
          <div className="rounded-2xl border border-indigo-400/20 bg-indigo-500/10">
            <div className="p-4 flex items-center justify-between gap-4">
              <div className="text-sm text-indigo-100">
                <span className="font-semibold">{selectedIds.size}</span>{" "}
                {selectedIds.size > 1 ? t("bulk.selected_products_plural") : t("bulk.selected_products_singular")}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => {
                    setShowCategoryModal(true);
                    setModalValue("");
                  }}
                  className={btn}
                >
                  {t("bulk.change_category")}
                </button>

                <button
                  onClick={() => {
                    setShowPriceModal(true);
                    setModalValue("");
                  }}
                  className={btn}
                >
                  {t("bulk.adjust_prices")}
                </button>

                <button
                  onClick={async () => {
                    try {
                      const updates = Array.from(selectedIds).map((id) => ({
                        id,
                        status: "ACTIVE" as const,
                      }));
                      const result = await updateProductsBulk(updates);
                      notify.success(result.message);
                      await loadData();
                      setSelectedIds(new Set());
                    } catch (err: any) {
                      notify.error(err.message || t("bulk.activate_error"));
                    }
                  }}
                  className="rounded-xl border border-emerald-800 bg-emerald-950/40 px-3 py-2 text-sm text-emerald-200 hover:bg-emerald-950/60"
                >
                  {t("bulk.activate")}
                </button>

                <button
                  onClick={async () => {
                    try {
                      const updates = Array.from(selectedIds).map((id) => ({
                        id,
                        status: "INACTIVE" as const,
                      }));
                      const result = await updateProductsBulk(updates);
                      notify.success(result.message);
                      await loadData();
                      setSelectedIds(new Set());
                    } catch (err: any) {
                      notify.error(err.message || t("bulk.deactivate_error"));
                    }
                  }}
                  className={btn}
                >
                  {t("bulk.deactivate")}
                </button>

                <button
                  onClick={async () => {
                    try {
                      const updates = Array.from(selectedIds).map((id) => ({
                        id,
                        isFeatured: true,
                      }));
                      const result = await updateProductsBulk(updates);
                      notify.success(result.message);
                      await loadData();
                      setSelectedIds(new Set());
                    } catch (err: any) {
                      notify.error(err.message || t("bulk.mark_featured_error"));
                    }
                  }}
                  className="rounded-xl border border-yellow-800 bg-yellow-950/40 px-3 py-2 text-sm text-yellow-200 hover:bg-yellow-950/60"
                >
                  {t("bulk.mark_featured")}
                </button>

                <button
                  onClick={async () => {
                    try {
                      const updates = Array.from(selectedIds).map((id) => ({
                        id,
                        isAvailable: false,
                      }));
                      const result = await updateProductsBulk(updates);
                      notify.success(result.message);
                      await loadData();
                      setSelectedIds(new Set());
                    } catch (err: any) {
                      notify.error(err.message || t("bulk.mark_unavailable_error"));
                    }
                  }}
                  className={btn}
                >
                  {t("bulk.mark_unavailable")}
                </button>

                <button
                  onClick={async () => {
                    const count = selectedIds.size;
                    const ok = await confirmAction({
                      title: t(count > 1 ? "bulk.delete_confirm_title_plural" : "bulk.delete_confirm_title_singular", { count }),
                      text: t("bulk.delete_confirm_text"),
                      tone: "danger",
                      confirmText: t("bulk.delete_confirm_yes"),
                      cancelText: t("common.cancel"),
                    });
                    if (!ok) return;
                    try {
                      await Promise.all([...selectedIds].map((id) => deleteProduct(id)));
                      setProducts((prev) => prev.filter((p) => !selectedIds.has(p.id)));
                      setSelectedIds(new Set());
                      notify.success(t(count > 1 ? "bulk.deleted_success_plural" : "bulk.deleted_success_singular", { count }));
                    } catch (err: any) {
                      notify.error(err.message || t("bulk.delete_error"));
                    }
                  }}
                  className="rounded-xl border border-red-800 bg-red-950/40 px-3 py-2 text-sm text-red-200 hover:bg-red-950/60"
                >
                  {t("common.delete")}
                </button>

                <button
                  onClick={() => {
                    setModalDeliveryModes([]);
                    setShowDeliveryModal(true);
                  }}
                  className={btn}
                >
                  {t("bulk.delivery_mode_btn")}
                </button>

                <button onClick={() => setSelectedIds(new Set())} className={btn}>
                  {t("bulk.deselect")}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Tabla */}
        <div className={`${card} overflow-hidden`}>
          {loading ? (
            <div className="p-12 text-center">
              <div className="inline-block animate-spin rounded-full h-10 w-10 border-2 border-slate-700 border-t-indigo-500" />
              <p className="mt-3 text-sm text-slate-300">{t("bulk.loading_products")}</p>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="p-12 text-center">
              <div className="mx-auto h-12 w-12 rounded-2xl border border-slate-800 bg-slate-900/50 flex items-center justify-center">
                <svg className="h-6 w-6 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.6}
                    d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
                  />
                </svg>
              </div>
              <p className="mt-3 text-base font-semibold text-slate-100">{t("bulk.empty_filtered_title")}</p>
              <p className="mt-1 text-sm text-slate-400">{t("bulk.empty_filtered_hint")}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full w-full">
                <thead className={`sticky top-0 z-10 backdrop-blur border-b ${isLight ? "bg-slate-50/95 border-slate-200" : "bg-slate-950/70 border-slate-800/70"}`}>
                  <tr>
                    <th className={`${thBase} w-14`}>
                      <input
                        type="checkbox"
                        checked={allSelected}
                        onChange={toggleSelectAll}
                        className="h-5 w-5 rounded border-slate-600 bg-slate-900 text-indigo-600 focus:ring-indigo-500"
                      />
                    </th>

                    <th
                      className={`${thBase} cursor-pointer select-none hover:text-indigo-300 transition-colors`}
                      onClick={() => handleSort("name")}
                    >
                      <div className="flex items-center gap-2">
                        {t("bulk.col_name")}
                        {sortField === "name" && (
                          <span className="text-indigo-300 text-base">{sortOrder === "asc" ? "↑" : "↓"}</span>
                        )}
                      </div>
                    </th>

                    <th className={thBase}>{t("bulk.col_category")}</th>

                    <th
                      className={`${thBase} cursor-pointer select-none hover:text-indigo-300 transition-colors`}
                      onClick={() => handleSort("price")}
                    >
                      <div className="flex items-center gap-2">
                        {t("bulk.col_price")}
                        {sortField === "price" && (
                          <span className="text-indigo-300 text-base">{sortOrder === "asc" ? "↑" : "↓"}</span>
                        )}
                      </div>
                    </th>

                    <th className={thBase}>{t("bulk.col_status")}</th>
                  </tr>
                </thead>

                <tbody className={`divide-y ${isLight ? "divide-slate-200" : "divide-slate-800/70"}`}>
                  {filteredProducts.map((product) => (
                    <tr
                      key={product.id}
                      className={`transition-colors cursor-pointer ${isLight ? "hover:bg-slate-50" : "hover:bg-slate-900/40"}`}
                      onClick={() => openEditPanel(product)}
                    >
                      <td className={tdBase} onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedIds.has(product.id)}
                          onChange={() => toggleSelect(product.id)}
                          className="h-5 w-5 rounded border-slate-600 bg-slate-900 text-indigo-600 focus:ring-indigo-500"
                        />
                      </td>

                      <td className={tdBase}>
                        <div className="flex items-center gap-4 min-w-0">
                          {product.imageUrl ? (
                            <img
                              src={resolveMediaUrl(product.imageUrl) || ""}
                              alt={product.name}
                              className="h-16 w-16 rounded-xl object-cover border border-slate-800 shrink-0"
                            />
                          ) : (
                            <div className="h-16 w-16 rounded-xl border border-slate-800 bg-slate-900/40 shrink-0 flex items-center justify-center">
                              <span className="text-2xl opacity-30">📦</span>
                            </div>
                          )}

                          <div className="min-w-0">
                            <div className="text-base text-slate-100 font-semibold truncate">{product.name}</div>
                            <div className="flex flex-wrap items-center gap-2 mt-1">
                              <span className="text-xs text-slate-500 font-mono">#{product.id}</span>
                              {(() => {
                                const st = parseStock((product as any).stock);
                                return <StockBadge stock={st} saleUnit={(product as any).saleUnit} formatted={st === null ? "" : formatStock(st, (product as any).saleUnit)} />;
                              })()}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className={tdBase}>
                        {product.category?.name ? (
                          <span className={`inline-flex items-center px-3 py-1.5 rounded-full text-sm font-medium border ${
                            isLight ? "border-slate-200 bg-slate-100 text-slate-600" : "border-slate-700/70 bg-slate-900/60 text-slate-200"
                          }`}>
                            {product.category.name}
                          </span>
                        ) : (
                          <span className={`text-sm italic ${isLight ? "text-slate-400" : "text-slate-500"}`}>{t("bulk.no_category_badge")}</span>
                        )}
                      </td>

                      <td className={tdBase}>
                        <div className="font-mono text-base text-slate-100 font-semibold">
                          ${Number(product.price || 0).toLocaleString()}
                        </div>
                        {(product as any).cost != null && (
                          <div className="font-mono text-xs text-slate-500 mt-0.5">
                            {t("bulk.cost_prefix")} ${Number((product as any).cost).toLocaleString()}
                          </div>
                        )}
                        {product.price != null && (product as any).cost != null && Number((product as any).cost) > 0 && (
                          <div className={`font-mono text-xs mt-0.5 ${Number(product.price) - Number((product as any).cost) >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                            +${(Number(product.price) - Number((product as any).cost)).toFixed(0)}{" "}
                            ({(((Number(product.price) - Number((product as any).cost)) / Number((product as any).cost)) * 100).toFixed(0)}%)
                          </div>
                        )}
                      </td>



                      <td className={tdBase}>
                        <span
                          className={`inline-flex items-center px-3 py-1.5 rounded-full border text-sm font-medium ${statusBadge(
                            product.status
                          )}`}
                        >
                          {product.status === "ACTIVE" ? t("bulk.status_active") : t("bulk.status_inactive")}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className={`border-t px-4 py-3 text-xs ${isLight ? "border-slate-200 bg-slate-50 text-slate-500" : "border-slate-800/70 bg-slate-950/70 text-slate-400"}`}>
                {t("bulk.tip_sort")}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal: Cambiar categoría */}
      {showCategoryModal && (
        <div className="anim-modal fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowCategoryModal(false)} />
          
          <div className={`relative rounded-2xl p-6 w-full max-w-md mx-4 border ${isLight ? "bg-white border-slate-200 shadow-xl" : "bg-slate-950 border-slate-800"}`}>
            <h3 className={`text-lg font-semibold mb-4 ${isLight ? "text-slate-900" : "text-slate-100"}`}>{t("bulk.change_category_modal_title")}</h3>

            <div className="mb-4">
              <label className={label}>{t("bulk.new_category_label")}</label>
              <select
                value={modalValue}
                onChange={(e) => setModalValue(e.target.value)}
                className={selectBase}
                autoFocus
              >
                <option value="">{t("bulk.select_placeholder")}</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex gap-2">
              <button
                onClick={async () => {
                  if (!modalValue) return notify.error(t("bulk.select_category_error"));

                  try {
                    const updates = Array.from(selectedIds).map((id) => ({
                      id,
                      categoryId: Number(modalValue),
                    }));
                    const result = await updateProductsBulk(updates);
                    notify.success(result.message);
                    await loadData();
                    setSelectedIds(new Set());
                    setShowCategoryModal(false);
                    setModalValue("");
                  } catch (err: any) {
                    notify.error(err.message || t("bulk.change_category_error"));
                  }
                }}
                className={btnPrimary}
              >
                {t("bulk.apply")}
              </button>
              <button onClick={() => setShowCategoryModal(false)} className={btn}>
                {t("common.cancel")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Ajustar precios */}
      {showPriceModal && (
        <div className="anim-modal fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowPriceModal(false)} />
          
          <div className={`relative rounded-2xl p-6 w-full max-w-md mx-4 border ${isLight ? "bg-white border-slate-200 shadow-xl" : "bg-slate-950 border-slate-800"}`}>
            <h3 className={`text-lg font-semibold mb-4 ${isLight ? "text-slate-900" : "text-slate-100"}`}>{t("bulk.adjust_prices_modal_title")}</h3>

            <div className="mb-4">
              <label className={label}>{t("bulk.adjust_percentage_label")}</label>
              <input
                type="number"
                value={modalValue}
                onChange={(e) => setModalValue(e.target.value)}
                className={inputBase}
                placeholder={t("bulk.adjust_percentage_placeholder")}
                autoFocus
              />
              <div className="mt-2 text-xs text-slate-400">
                {t("bulk.adjust_percentage_hint")}
              </div>
            </div>

            {/* Redondeo */}
            <div className="mb-5">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={roundPrices}
                  onChange={(e) => setRoundPrices(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-600 bg-slate-800 accent-indigo-500 cursor-pointer"
                />
                <span className="text-sm text-slate-300">{t("bulk.round_prices_label")}</span>
              </label>

              {roundPrices && (
                <div className="mt-3 ml-6">
                  <select
                    value={roundTo}
                    onChange={(e) => setRoundTo(Number(e.target.value) as 10 | 50 | 100)}
                    className={inputBase}
                  >
                    <option value={10}>{t("bulk.round_to_10")}</option>
                    <option value={50}>{t("bulk.round_to_50")}</option>
                    <option value={100}>{t("bulk.round_to_100")}</option>
                  </select>
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <button
                onClick={async () => {
                  if (!modalValue) return notify.error(t("bulk.percentage_required_error"));

                  try {
                    const percentage = Number(modalValue);
                    const updates = Array.from(selectedIds).map((id) => {
                      const product = products.find((p) => p.id === id);
                      if (!product || !product.price) return null;

                      const currentPrice = Number(product.price);
                      const rawPrice = currentPrice * (1 + percentage / 100);
                      const newPrice = roundPrices
                        ? Math.round(rawPrice / roundTo) * roundTo
                        : Math.round(rawPrice);

                      return { id, price: Math.max(0, newPrice) };
                    }).filter(Boolean);

                    const result = await updateProductsBulk(updates as any);
                    notify.success(result.message);
                    await loadData();
                    setSelectedIds(new Set());
                    setShowPriceModal(false);
                    setModalValue("");
                    setRoundPrices(false);
                    setRoundTo(10);
                  } catch (err: any) {
                    notify.error(err.message || t("bulk.adjust_prices_error"));
                  }
                }}
                className={btnPrimary}
              >
                {t("bulk.apply")}
              </button>
              <button
                onClick={() => {
                  setShowPriceModal(false);
                  setModalValue("");
                  setRoundPrices(false);
                  setRoundTo(10);
                }}
                className={btn}
              >
                {t("common.cancel")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Cambiar modalidad de entrega */}
      {showDeliveryModal && (
        <div className="anim-modal fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowDeliveryModal(false)} />

          <div className={`relative rounded-2xl p-6 w-full max-w-md mx-4 border ${isLight ? "bg-white border-slate-200 shadow-xl" : "bg-slate-950 border-slate-800"}`}>
            <h3 className={`text-lg font-semibold mb-1 ${isLight ? "text-slate-900" : "text-slate-100"}`}>{t("bulk.delivery_modal_title")}</h3>
            <p className={`text-sm mb-4 ${isLight ? "text-slate-500" : "text-slate-400"}`}>{t("bulk.delivery_modal_subtitle", { count: selectedIds.size })}</p>

            <div className="mb-6 space-y-3">
              {DELIVERY_MODES.map(({ value, label }) => (
                <label key={value} className="flex items-center gap-3 cursor-pointer group">
                  <input
                    type="checkbox"
                    checked={modalDeliveryModes.includes(value)}
                    onChange={(e) => {
                      if (e.target.checked) setModalDeliveryModes([...modalDeliveryModes, value]);
                      else setModalDeliveryModes(modalDeliveryModes.filter((m) => m !== value));
                    }}
                    className="h-5 w-5 rounded border-slate-600 bg-slate-900 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="text-sm text-slate-200 group-hover:text-indigo-300 transition-colors">{label}</span>
                </label>
              ))}
              <p className="text-xs text-slate-500 pt-1">{t("bulk.delivery_modes_hint")}</p>
            </div>

            <div className="flex gap-2">
              <button
                onClick={async () => {
                  try {
                    const updates = Array.from(selectedIds).map((id) => ({
                      id,
                      deliveryModes: modalDeliveryModes,
                    }));
                    const result = await updateProductsBulk(updates as any);
                    notify.success(result.message);
                    await loadData();
                    setSelectedIds(new Set());
                    setShowDeliveryModal(false);
                    setModalDeliveryModes([]);
                  } catch (err: any) {
                    notify.error(err.message || t("bulk.delivery_change_error"));
                  }
                }}
                className={btnPrimary}
              >
                {t("bulk.apply")}
              </button>
              <button onClick={() => setShowDeliveryModal(false)} className={btn}>
                {t("common.cancel")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Panel lateral */}
      {editingProduct && (
        <div className="fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={closeEditPanel} />

          <div className={`absolute right-0 top-0 h-full w-full max-w-md border-l shadow-2xl ${isLight ? "border-slate-200 bg-white" : "border-slate-800/80 bg-slate-950"}`}>
            <div className="h-full overflow-y-auto">
              {/* Header */}
              <div className={`p-5 border-b ${isLight ? "border-slate-200" : "border-slate-800/80"}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className={`text-lg font-semibold truncate ${isLight ? "text-slate-900" : "text-slate-100"}`}>{t("bulk.edit_panel_title")}</div>
                    <div className={`mt-1 text-xs ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                      ID <span className={`font-mono ${isLight ? "text-slate-700" : "text-slate-200"}`}>#{editingProduct.id}</span>
                    </div>
                  </div>

                  <button
                    onClick={closeEditPanel}
                    className={`rounded-xl border px-2.5 py-1.5 ${isLight ? "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 shadow-sm" : "border-slate-800 bg-slate-900/70 text-slate-200 hover:bg-slate-800/60"}`}
                  >
                    ✕
                  </button>
                </div>
              </div>

              <div className="p-5 space-y-4">
                {/* Imagen */}
                <div className="rounded-2xl border border-slate-800/80 bg-slate-950/40 p-4">
                  <MultiImagePicker
                    label={t("products.images_label")}
                    value={editForm.images}
                    onChange={(images) => setEditForm((f) => ({ ...f, images }))}
                  />
                </div>

                {/* Datos */}
                <div className="rounded-2xl border border-slate-800/80 bg-slate-950/40 p-4">
                  <div className="grid gap-4">
                    <div>
                      <label className={label}>{t("bulk.name_label")}</label>
                      <input
                        type="text"
                        value={editForm.name}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        className={inputBase}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={label}>{t("bulk.price_label")}</label>
                        <input
                          type="number"
                          value={editForm.price}
                          onChange={(e) => setEditForm({ ...editForm, price: e.target.value })}
                          className={inputBase}
                        />
                      </div>
                      <div>
                        <label className={label}>{t("bulk.cost_label")}</label>
                        <input
                          type="number"
                          value={editForm.cost}
                          onChange={(e) => setEditForm({ ...editForm, cost: e.target.value })}
                          className={inputBase}
                        />
                      </div>
                    </div>

                    <StockField
                      value={editForm.stock}
                      onChange={(stock) => setEditForm((f) => ({ ...f, stock }))}
                      saleUnit={(editingProduct as any)?.saleUnit}
                      compact
                    />

                    {(() => {
                      const pv = Number(editForm.price);
                      const c = Number(editForm.cost);
                      if (!editForm.price || !editForm.cost || isNaN(pv) || isNaN(c) || c <= 0 || pv <= 0) return null;
                      const profit = pv - c;
                      const pct = (profit / c) * 100;
                      const isPositive = profit >= 0;
                      return (
                        <div className={`flex items-center gap-3 px-4 py-2.5 rounded-xl border text-sm ${isPositive ? "border-emerald-800/50 bg-emerald-950/30" : "border-red-800/50 bg-red-950/30"}`}>
                          <span className="text-slate-400 text-xs">{t("bulk.profit_label")}</span>
                          <span className={`font-mono font-semibold ${isPositive ? "text-emerald-300" : "text-red-300"}`}>
                            ${profit.toFixed(2)}
                          </span>
                          <span className={`font-mono text-xs ${isPositive ? "text-emerald-400" : "text-red-400"}`}>
                            ({pct.toFixed(1)}%)
                          </span>
                        </div>
                      );
                    })()}

                    <div>
                      <label className={label}>{t("common.order")}</label>
                      <input
                        type="number"
                        value={editForm.sortOrder}
                        onChange={(e) => setEditForm({ ...editForm, sortOrder: e.target.value })}
                        className={inputBase}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={label}>{t("bulk.category_label")}</label>
                        <select
                          value={editForm.categoryId}
                          onChange={(e) => setEditForm({ ...editForm, categoryId: e.target.value })}
                          className={selectBase}
                        >
                          <option value="">{t("bulk.no_category_option")}</option>
                          {categories.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className={label}>{t("bulk.status_label")}</label>
                        <select
                          value={editForm.status}
                          onChange={(e) => setEditForm({ ...editForm, status: e.target.value as any })}
                          className={selectBase}
                        >
                          <option value="ACTIVE">{t("common.active")}</option>
                          <option value="INACTIVE">{t("common.inactive")}</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className={label}>{t("common.description")}</label>
                      <textarea
                        value={editForm.description}
                        onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                        rows={4}
                        className={`${inputBase} resize-none`}
                        placeholder={t("bulk.description_placeholder")}
                      />
                    </div>

                    {/* ✨ MÓDULO 5+6: Toggles */}
                    <div className="rounded-2xl border border-slate-800/80 bg-slate-950/40 p-4">
                      <div className="space-y-3">
                        <label className="flex items-center gap-3 cursor-pointer group">
                          <input
                            type="checkbox"
                            checked={editForm.isFeatured}
                            onChange={(e) => setEditForm({ ...editForm, isFeatured: e.target.checked })}
                            className="h-5 w-5 rounded border-slate-600 bg-slate-900 text-indigo-600 focus:ring-indigo-500"
                          />
                          <div>
                            <div className="text-sm font-medium text-slate-200 group-hover:text-indigo-300 transition-colors">
                              {t("bulk.featured_label")}
                            </div>
                            <div className="text-xs text-slate-500">{t("bulk.featured_hint")}</div>
                          </div>
                        </label>

                        <label className="flex items-center gap-3 cursor-pointer group">
                          <input
                            type="checkbox"
                            checked={editForm.isAvailable}
                            onChange={(e) => setEditForm({ ...editForm, isAvailable: e.target.checked })}
                            className="h-5 w-5 rounded border-slate-600 bg-slate-900 text-indigo-600 focus:ring-indigo-500"
                          />
                          <div>
                            <div className="text-sm font-medium text-slate-200 group-hover:text-indigo-300 transition-colors">
                              {t("bulk.available_label")}
                            </div>
                            <div className="text-xs text-slate-500">{t("bulk.available_hint")}</div>
                          </div>
                        </label>

                        <label className="flex items-center gap-3 cursor-pointer group">
                          <input
                            type="checkbox"
                            checked={editForm.isOnSale}
                            onChange={(e) => setEditForm({ ...editForm, isOnSale: e.target.checked })}
                            className="h-5 w-5 rounded border-slate-600 bg-slate-900 text-indigo-600 focus:ring-indigo-500"
                          />
                          <div>
                            <div className="text-sm font-medium text-slate-200 group-hover:text-indigo-300 transition-colors">
                              {t("bulk.on_sale_label")}
                            </div>
                            <div className="text-xs text-slate-500">{t("bulk.on_sale_hint")}</div>
                          </div>
                        </label>
                      </div>
                    </div>

                    {/* ✨ MÓDULO 6: Modalidad de entrega */}
                    <div className="rounded-2xl border border-slate-800/80 bg-slate-950/40 p-4">
                      <div className={`${label} mb-3`}>{t("bulk.delivery_modal_title")}</div>
                      <div className="space-y-3">
                        {DELIVERY_MODES.map(({ value, label: modeLabel }) => (
                          <label key={value} className="flex items-center gap-3 cursor-pointer group">
                            <input
                              type="checkbox"
                              checked={editForm.deliveryModes.includes(value)}
                              onChange={(e) => {
                                const next = e.target.checked
                                  ? [...editForm.deliveryModes, value]
                                  : editForm.deliveryModes.filter((m) => m !== value);
                                setEditForm({ ...editForm, deliveryModes: next });
                              }}
                              className="h-5 w-5 rounded border-slate-600 bg-slate-900 text-indigo-600 focus:ring-indigo-500"
                            />
                            <span className="text-sm text-slate-200 group-hover:text-indigo-300 transition-colors">
                              {modeLabel}
                            </span>
                          </label>
                        ))}
                      </div>
                      <p className="mt-2 text-xs text-slate-500">{t("bulk.delivery_modes_hint")}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className={`sticky bottom-0 border-t backdrop-blur p-4 ${isLight ? "border-slate-200 bg-white/95" : "border-slate-800/80 bg-slate-950/80"}`}>
                <div className="flex gap-2">
                  <button onClick={handleSaveEdit} className={`flex-1 ${btnPrimary}`}>
                    {t("common.save")}
                  </button>
                  <button onClick={closeEditPanel} className={btn}>
                    {t("common.cancel")}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}