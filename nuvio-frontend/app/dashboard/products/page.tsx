"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslation } from "@/context/LanguageContext";

import { PageShell } from "@/components/layout/PageShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/Card";
import { SortableList } from "@/components/ui/SortableList";

import { resolveMediaUrl } from "@/lib/media";
import VariantsPanel from "../settings/variants/VariantsPanel";

import {
  listCategories,
  type Category,
  listProducts,
  listProductLabels,
  createProduct,
  updateProduct,
  deleteProduct,
  type Product,
  listSections,
  type Section,
  getMyBusiness,
  PLAN_LIMITS,
  type PlanType,
  listVariantGroups,
  type VariantGroupData,
} from "@/lib/api";
import { labelsOf, type BusinessType } from "@/lib/businessType";

import { confirmAction } from "@/lib/confirm";
import { notify } from "@/lib/notify";
import { MultiImagePicker } from "@/components/ui/MultiImagePicker";
import { StockField, StockBadge } from "@/components/ui/StockField";
import { parseStock, formatStock } from "@/lib/stock";
import { TagInput } from "@/components/ui/TagInput";


type StoredUser = {
  id: number;
  name: string;
  email: string;
  role: string;
  status?: string;
};

type StatusFilter = "ALL" | "ACTIVE" | "INACTIVE";

export default function ProductsPage() {
  const router = useRouter();
  const { t } = useTranslation();

  const [user, setUser] = useState<StoredUser | null>(null);
  const [plan, setPlan] = useState<PlanType>("BASICO");
  const [businessType, setBusinessType] = useState<BusinessType>("GASTRO");

  // Presets de etiquetas por rubro (derivado — cambia si el dueño edita el rubro).
  const PRODUCT_LABELS = useMemo(
    () => labelsOf(businessType).map((l) => ({ value: l.value, label: `${l.emoji} ${l.label}` })),
    [businessType],
  );

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [view, setView] = useState<"create" | "list" | "variants">("create");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // filtros
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");

  // ✨ NUEVO: Secciones para crear
  const [newSections, setNewSections] = useState<Section[]>([]);
  const [loadingSections, setLoadingSections] = useState(false);

  // crear
  const [newName, setNewName] = useState("");
  const [newPrice, setNewPrice] = useState<string>("");
  const [newCost, setNewCost] = useState<string>("");
  // Stock: vacío = ilimitado.
  const [newStock, setNewStock] = useState<string>("");
  const [newCategoryId, setNewCategoryId] = useState<string>("");
  const [newSectionId, setNewSectionId] = useState<string>(""); // ✨ NUEVO
  const [newDescription, setNewDescription] = useState<string>("");
  const [newSortOrder, setNewSortOrder] = useState<string>("1");
  // Fotos del producto: la primera es la portada.
  const [newImages, setNewImages] = useState<string[]>([]);

  // ✨ NUEVO: Secciones para editar
  const [editSections, setEditSections] = useState<Section[]>([]);

  // edición (inline)
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editPrice, setEditPrice] = useState<string>("");
  const [editCost, setEditCost] = useState<string>("");
  const [editStock, setEditStock] = useState<string>("");
  const [editCategoryId, setEditCategoryId] = useState<string>("");
  const [editSectionId, setEditSectionId] = useState<string>(""); // ✨ NUEVO
  const [editDescription, setEditDescription] = useState<string>("");
  const [editSortOrder, setEditSortOrder] = useState<string>("0");
  const [editImages, setEditImages] = useState<string[]>([]);

    // ✨ MÓDULO 5: Destacado y disponibilidad
  const [newIsFeatured, setNewIsFeatured] = useState(false);
  const [newIsAvailable, setNewIsAvailable] = useState(true);

  const [editIsFeatured, setEditIsFeatured] = useState(false);
  const [editIsAvailable, setEditIsAvailable] = useState(true);

  // ✨ MÓDULO 6: Modalidad de entrega y oferta
  const [newDeliveryModes, setNewDeliveryModes] = useState<string[]>([]);
  const [newIsOnSale, setNewIsOnSale] = useState(false);
  const [newLabels, setNewLabels] = useState<string[]>([]);
  const [newCustomLabels, setNewCustomLabels] = useState<string[]>([]);
  const [newSaleUnit, setNewSaleUnit] = useState<"UNIT" | "KG" | "G100" | "DOCENA">("UNIT");
  const [newAllowFlavors, setNewAllowFlavors] = useState(false);
  const [newMaxFlavors, setNewMaxFlavors] = useState(3);
  const [newFlavorCategories, setNewFlavorCategories] = useState<string[]>([]);

  const [editDeliveryModes, setEditDeliveryModes] = useState<string[]>([]);
  const [editIsOnSale, setEditIsOnSale] = useState(false);
  const [editLabels, setEditLabels] = useState<string[]>([]);
  const [editCustomLabels, setEditCustomLabels] = useState<string[]>([]);
  const [editSaleUnit, setEditSaleUnit] = useState<"UNIT" | "KG" | "G100" | "DOCENA">("UNIT");
  const [editAllowFlavors, setEditAllowFlavors] = useState(false);
  const [editMaxFlavors, setEditMaxFlavors] = useState(3);
  const [editFlavorCategories, setEditFlavorCategories] = useState<string[]>([]);

  // Variantes
  const [variantGroupsList, setVariantGroupsList] = useState<VariantGroupData[]>([]);
  const [newVariantGroupIds, setNewVariantGroupIds] = useState<number[]>([]);
  const [editVariantGroupIds, setEditVariantGroupIds] = useState<number[]>([]);

  // Cache de categorías de sabores existentes (para autocomplete del producto)
  const [flavorCategoriesAvailable, setFlavorCategoriesAvailable] = useState<string[]>([]);

  const [existingLabels, setExistingLabels] = useState<string[]>([]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const raw = localStorage.getItem("nuvio_user");
    if (!raw) return router.replace("/login");

    try {
      const u = JSON.parse(raw) as StoredUser;
      setUser(u);
      const expires = (u as any)?.planExpiresAt;
      const effectivePlan: PlanType =
        expires && new Date(expires) <= new Date() ? "BASICO" : ((u as any)?.plan ?? "BASICO");
      setPlan(effectivePlan);

      if (u?.role === "SUPERADMIN") router.replace("/admin");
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

  // ✨ NUEVO: Cargar secciones cuando cambia la categoría (crear)
  useEffect(() => {
    if (!newCategoryId || newCategoryId === "") {
      setNewSections([]);
      setNewSectionId("");
      return;
    }

    const categoryId = Number(newCategoryId);
    if (isNaN(categoryId)) return;

    setLoadingSections(true);
    listSections(categoryId)
      .then((sections) => {
        setNewSections(sections);
        setNewSectionId(""); // Reset sección seleccionada
      })
      .catch((err) => {
        console.error("Error cargando secciones:", err);
        setNewSections([]);
      })
      .finally(() => setLoadingSections(false));
  }, [newCategoryId]);

  // ✨ NUEVO: Cargar secciones cuando cambia la categoría (editar)
  useEffect(() => {
    if (!editCategoryId || editCategoryId === "") {
      setEditSections([]);
      setEditSectionId("");
      return;
    }

    const categoryId = Number(editCategoryId);
    if (isNaN(categoryId)) return;

    setLoadingSections(true);
    listSections(categoryId)
      .then((sections) => {
        setEditSections(sections);
        // No resetear editSectionId aquí porque estamos editando
      })
      .catch((err) => {
        console.error("Error cargando secciones:", err);
        setEditSections([]);
      })
      .finally(() => setLoadingSections(false));
  }, [editCategoryId]);

  async function refresh() {
    try {
      setLoading(true);
      setError(null);

      const cats = await listCategories();
      setCategories(cats.categories ?? []);

      const prods = await listProducts();
      setProducts(prods.products ?? []);

      // Rubro para decidir qué etiquetas sugerimos
      try {
        const biz = await getMyBusiness();
        if (biz?.businessType) setBusinessType(biz.businessType as BusinessType);
      } catch { /* no bloquear la pantalla si falla */ }

      // Grupos de variantes
      try {
        const vgRes = await listVariantGroups();
        setVariantGroupsList(vgRes.variantGroups.filter((g) => g.isActive));
      } catch { /* opcional */ }

      // Categorías de sabores existentes (autocomplete del filtro por producto)
      try {
        const { listFlavors } = await import("@/lib/api");
        const { flavors } = await listFlavors();
        const cats = Array.from(new Set(flavors.map((f) => f.category).filter(Boolean))) as string[];
        setFlavorCategoriesAvailable(cats.sort());
      } catch { /* opcional */ }

      const lbls = await listProductLabels();
      setExistingLabels(lbls);

    } catch (e: any) {
      const msg = e?.message || "No se pudieron cargar productos/categorías.";
      console.error(e);
      setError(msg);
      notify.error(msg);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!user) return;
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const categoryNameById = useMemo(() => {
    const map = new Map<number, string>();
    categories.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [categories]);

  const filtered = useMemo(() => {
    const qq = q.trim().toLowerCase();

    return [...products]
      .filter((p) => {
        if (statusFilter === "ALL") return true;
        return p.status === statusFilter;
      })
      .filter((p) => {
        if (!qq) return true;
        const cat = p.categoryId ? categoryNameById.get(p.categoryId) ?? "" : "";
        return (
          p.name.toLowerCase().includes(qq) ||
          (p.description ?? "").toLowerCase().includes(qq) ||
          cat.toLowerCase().includes(qq)
        );
      })
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.id - b.id);
  }, [products, q, statusFilter, categoryNameById]);

  const activeList = useMemo(() => filtered.filter((p) => p.status === "ACTIVE"), [filtered]);
  const inactiveList = useMemo(() => filtered.filter((p) => p.status !== "ACTIVE"), [filtered]);

  const activeCount = useMemo(() => products.filter((p) => p.status === "ACTIVE").length, [products]);
  const inactiveCount = useMemo(() => products.filter((p) => p.status !== "ACTIVE").length, [products]);

  async function onCreate() {
    const name = newName.trim();
    if (!name) return;

    const priceNum = Number(newPrice);
    if (!newPrice.trim() || Number.isNaN(priceNum)) return notify.error("El precio debe ser un número.");

    const sortOrderNum = Number(newSortOrder);
    if (Number.isNaN(sortOrderNum)) return notify.error("El orden debe ser un número.");

    const catId = newCategoryId.trim() === "" ? null : Number(newCategoryId);
    if (newCategoryId.trim() !== "" && Number.isNaN(catId as any)) return notify.error("Categoría inválida.");

    // ✨ NUEVO: sectionId
    const secId = newSectionId.trim() === "" ? null : Number(newSectionId);
    if (newSectionId.trim() !== "" && Number.isNaN(secId as any)) return notify.error("Subcategoría inválida.");

    try {
      setLoading(true);
      setError(null);

      await createProduct({
        name,
        price: priceNum,
        cost: newCost.trim() ? Number(newCost) : null,
        stock: newStock.trim() ? Math.max(0, Number(newStock)) : null,
        categoryId: catId,
        sectionId: secId,
        description: newDescription.trim() ? newDescription.trim() : null,
        sortOrder: sortOrderNum,
        imageUrl: newImages[0] ?? null,
        images: newImages,
        isFeatured: newIsFeatured,
        isAvailable: newIsAvailable,
        deliveryModes: newDeliveryModes,
        isOnSale: newIsOnSale,
        labels: [...newLabels, ...newCustomLabels],
        saleUnit: newSaleUnit,
        allowFlavorSelection: newAllowFlavors,
        maxFlavors: newMaxFlavors,
        flavorCategories: newFlavorCategories,
        variantGroupIds: newVariantGroupIds,
      } as any);

      setNewName("");
      setNewPrice("");
      setNewCost("");
      setNewCategoryId("");
      setNewSectionId("");
      setNewDescription("");
      setNewSortOrder("0");
      setNewImages([]);
      setNewIsFeatured(false);
      setNewIsAvailable(true);
      setNewDeliveryModes([]);
      setNewIsOnSale(false);
      setNewLabels([]);
      setNewCustomLabels([]);
      setNewSaleUnit("UNIT");
      setNewStock("");
      setNewAllowFlavors(false);
      setNewMaxFlavors(3);
      setNewFlavorCategories([]);
      setNewVariantGroupIds([]);

      notify.success(t("products.created_success"));
      await refresh();
    } catch (e: any) {
      console.error(e);
      const msg = e?.message || t("products.create_error");
      setError(msg);
      notify.error(msg);
    } finally {
      setLoading(false);
    }
  }

  async function startEdit(p: Product) {
    if (p.status === "ACTIVE") {
      const deactivate = await confirmAction({
        title: "¿Desactivar mientras editás?",
        text: "Se recomienda desactivar el producto para que los clientes no vean datos desactualizados durante la edición.",
        icon: "question",
        tone: "primary",
        confirmText: "Desactivar y editar",
        cancelText: "Editar sin desactivar",
      });
      if (deactivate) {
        try {
          await updateProduct(p.id, { status: "INACTIVE" } as any);
          setProducts((prev) => prev.map((x) => x.id === p.id ? { ...x, status: "INACTIVE" } : x));
        } catch {
          notify.error("No se pudo desactivar el producto");
        }
      }
    }

    setEditingId(p.id);
    setEditName(p.name);
    setEditPrice(p.price == null ? "" : String(p.price));
    setEditCost((p as any).cost == null ? "" : String((p as any).cost));
    {
      const st = parseStock((p as any).stock);
      setEditStock(st === null ? "" : String(st));
    }
    setEditCategoryId(p.categoryId == null ? "" : String(p.categoryId));
    setEditSectionId((p as any).sectionId == null ? "" : String((p as any).sectionId));
    setEditDescription(p.description ?? "");
    setEditSortOrder(p.sortOrder == null ? "1" : String(p.sortOrder));
    setEditImages(
      Array.from(new Set([p.imageUrl, ...((p as any).images ?? [])].filter((u): u is string => !!u && !!String(u).trim())))
    );
    setEditIsFeatured((p as any).isFeatured ?? false);
    setEditIsAvailable((p as any).isAvailable ?? true);
    setEditDeliveryModes((p as any).deliveryModes ?? []);
    setEditIsOnSale((p as any).isOnSale ?? false);
    const allLabels: string[] = (p as any).labels ?? [];
    const systemValues = PRODUCT_LABELS.map((l) => l.value);
    setEditLabels(allLabels.filter((l) => systemValues.includes(l)));
    setEditCustomLabels(allLabels.filter((l) => !systemValues.includes(l)));
    setEditSaleUnit(((p as any).saleUnit as "UNIT" | "KG" | "G100" | "DOCENA") ?? "UNIT");
    setEditAllowFlavors(!!(p as any).allowFlavorSelection);
    setEditMaxFlavors((p as any).maxFlavors ?? 3);
    setEditFlavorCategories((p as any).flavorCategories ?? []);
    setEditVariantGroupIds(((p as any).variantLinks ?? []).map((l: any) => l.variantGroupId));
  }

  function cancelEdit() {
    setEditingId(null);
    setEditName("");
    setEditPrice("");
    setEditCost("");
    setEditStock("");
    setEditCategoryId("");
    setEditSectionId(""); // ✨ NUEVO
    setEditDescription("");
    setEditSortOrder("0");
    setEditImages([]);

    setEditIsFeatured(false);
    setEditIsAvailable(true);
    setEditDeliveryModes([]);
    setEditIsOnSale(false);
    setEditLabels([]);
    setEditCustomLabels([]);
    setEditVariantGroupIds([]);
  }

  async function saveEdit(productId: number) {
    const name = editName.trim();
    if (!name) return notify.error("El nombre no puede quedar vacío.");

    const priceNum = Number(editPrice);
    if (!editPrice.trim() || Number.isNaN(priceNum)) return notify.error("El precio debe ser un número.");

    const sortOrderNum = Number(editSortOrder);
    if (Number.isNaN(sortOrderNum)) return notify.error("El orden debe ser un número.");

    const catId = editCategoryId.trim() === "" ? null : Number(editCategoryId);
    if (editCategoryId.trim() !== "" && Number.isNaN(catId as any)) return notify.error("Categoría inválida.");

    // ✨ NUEVO: sectionId
    const secId = editSectionId.trim() === "" ? null : Number(editSectionId);
    if (editSectionId.trim() !== "" && Number.isNaN(secId as any)) return notify.error("Subcategoría inválida.");

    try {
      setLoading(true);
      setError(null);

      await updateProduct(productId, {
        name,
        price: priceNum,
        cost: editCost.trim() ? Number(editCost) : null,
        stock: editStock.trim() ? Math.max(0, Number(editStock)) : null,
        categoryId: catId,
        sectionId: secId,
        description: editDescription.trim() ? editDescription.trim() : null,
        sortOrder: sortOrderNum,
        imageUrl: editImages[0] ?? null,
        images: editImages,
        isFeatured: editIsFeatured,
        isAvailable: editIsAvailable,
        deliveryModes: editDeliveryModes,
        isOnSale: editIsOnSale,
        labels: [...editLabels, ...editCustomLabels],
        saleUnit: editSaleUnit,
        allowFlavorSelection: editAllowFlavors,
        maxFlavors: editMaxFlavors,
        flavorCategories: editFlavorCategories,
        variantGroupIds: editVariantGroupIds,
      } as any);

      notify.success("Producto actualizado ✅");
      cancelEdit();
      await refresh();
    } catch (e: any) {
      console.error(e);
      const msg = e?.message || "No se pudo actualizar el producto.";
      setError(msg);
      notify.error(msg);
    } finally {
      setLoading(false);
    }
  }

  async function toggleStatus(p: Product) {
    try {
      setLoading(true);
      setError(null);

      const next = p.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";

      const maxActive = Math.max(0, ...products.filter((x) => x.status === "ACTIVE").map((x) => x.sortOrder ?? 0));

      await updateProduct(p.id, {
        status: next,
        sortOrder: next === "ACTIVE" ? maxActive + 1 : p.sortOrder,
      } as any);

      setProducts((prev) =>
        prev.map((x) =>
          x.id === p.id ? { ...x, status: next, sortOrder: next === "ACTIVE" ? maxActive + 1 : x.sortOrder } : x
        )
      );

      notify.success(next === "ACTIVE" ? t("products.activated") : t("products.deactivated"));
      await refresh();
    } catch (e: any) {
      const msg = e?.message || "No se pudo cambiar el estado.";
      setError(msg);
      notify.error(msg);
    } finally {
      setLoading(false);
    }
  }

  async function onDelete(p: Product) {
    const ok = await confirmAction({
      title: `¿Eliminar "${p.name}"?`,
      text: "Se borra definitivamente del menú. No se puede deshacer.",
      tone: "danger",
      confirmText: "Sí, eliminar",
    });

    if (!ok) return;

    try {
      setLoading(true);
      setError(null);

      await deleteProduct(p.id);

      setProducts((prev) => prev.filter((x) => x.id !== p.id));

      notify.success(t("products.deleted"));
    } catch (e: any) {
      const msg = e?.message || "No se pudo eliminar.";
      setError(msg);
      notify.error(msg);
    } finally {
      setLoading(false);
    }
  }

  async function persistProductOrder(next: Product[]) {
    const normalized = next.map((p, idx) => ({ ...p, sortOrder: idx + 1 }));

    setProducts((prev) =>
      prev.map((p) => {
        const found = normalized.find((x) => x.id === p.id);
        return found ? { ...p, sortOrder: found.sortOrder } : p;
      })
    );

    const changed = normalized.filter((p) => {
      const old = products.find((x) => x.id === p.id);
      return (old?.sortOrder ?? 0) !== p.sortOrder;
    });

    if (changed.length === 0) return;

    try {
      await Promise.all(changed.map((p) => updateProduct(p.id, { sortOrder: p.sortOrder } as any)));
      notify.success(t("products.order_updated"));
      await refresh();
    } catch (e: any) {
      notify.error(e?.message || t("products.order_error"));
      await refresh();
    }
  }

  async function handleExportExcel() {
    try {
      const token = localStorage.getItem("nuvio_token");
      const businessId = localStorage.getItem("nuvio_business_id");
      const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3001";
      const res = await fetch(`${apiBase}/api/business/${businessId}/products/export`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Error exportando");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `productos-${new Date().toISOString().slice(0, 10)}.xlsx`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      notify.error(e?.message || t("products.export_error"));
    }
  }

  if (!user) return null;

  return (
    <PageShell>
      <PageHeader
        title={t("products.title")}
        subtitle={t("products.subtitle")}
        user={{ name: user.name, email: user.email }}
        onLogout={handleLogout}
      />

      <main className="space-y-6">
        {/* top bar */}
        <div className="space-y-2">
          {/* Fila 1: botones de acción */}
          <div className="flex items-center gap-2 flex-wrap">
            <Link href="/dashboard" className="inline-flex items-center gap-2 rounded-xl border border-slate-700/60 bg-slate-900/60 px-3 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:border-slate-500 hover:text-slate-100 transition-all">
              <span className="hidden sm:inline">{t("common.back_dashboard")}</span>
            </Link>

            <Link href="/dashboard/products/import">
              <button className="px-3 py-2 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700">
                {t("products.import_excel")}
              </button>
            </Link>

            <button
              onClick={handleExportExcel}
              className="px-3 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
            >
              {t("products.export_excel")}
            </button>
          </div>

          {/* Fila 2: búsqueda y filtro */}
          <div className="flex items-center gap-2">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("products.search_placeholder")}
              className="flex-1 min-w-0 rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="shrink-0 rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
            >
              <option value="ALL">{t("products.filter_all")}</option>
              <option value="ACTIVE">{t("products.filter_active")}</option>
              <option value="INACTIVE">{t("products.filter_inactive")}</option>
            </select>
          </div>
        </div>

        {error && (
          <Card>
            <p className="text-sm text-red-400">{error}</p>
          </Card>
        )}

        {/* stats */}
        <div className="grid gap-4 grid-cols-3">
          <Card>
            <div className="text-xs text-slate-400">{t("products.stat_total")}</div>
            <div className="text-2xl font-semibold text-slate-100">{products.length}</div>
          </Card>
          <Card>
            <div className="text-xs text-slate-400">{t("products.stat_active")}</div>
            <div className="text-2xl font-semibold text-slate-100">{activeCount}</div>
          </Card>
          <Card>
            <div className="text-xs text-slate-400">{t("products.stat_inactive")}</div>
            <div className="text-2xl font-semibold text-slate-100">{inactiveCount}</div>
          </Card>
        </div>

        {/* view toggle */}
        <div className="flex gap-2">
          <button
            onClick={() => setView("create")}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              view === "create"
                ? "bg-indigo-600 text-white"
                : "border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
            }`}
          >
            {t("products.tab_new")}
          </button>
          <button
            onClick={() => setView("variants")}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              view === "variants"
                ? "bg-indigo-600 text-white"
                : "border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
            }`}
          >
            {t("products.tab_variants")}
          </button>
          <button
            onClick={() => setView("list")}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              view === "list"
                ? "bg-indigo-600 text-white"
                : "border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
            }`}
          >
            {t("products.tab_list", { count: activeCount + inactiveCount })}
          </button>
        </div>

        {/* crear */}
        {view === "create" && <Card>
          <div className="grid gap-3 md:grid-cols-12">
            <div className="md:col-span-4">
              <label className="block text-sm text-slate-300 mb-1">Nombre</label>
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm text-slate-300 mb-1">{t("products.price_label")}</label>
              <input
                type="number"
                min="0"
                step="any"
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
                className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm text-slate-300 mb-1">{t("products.cost_label")}</label>
              <input
                type="number"
                min="0"
                step="any"
                value={newCost}
                onChange={(e) => setNewCost(e.target.value)}
                placeholder="Opcional"
                className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
              />
            </div>

            <div className="md:col-span-4">
              <StockField value={newStock} onChange={setNewStock} saleUnit={newSaleUnit} />
            </div>

            {(() => {
              const p = Number(newPrice);
              const c = Number(newCost);
              if (!newPrice.trim() || !newCost.trim() || isNaN(p) || isNaN(c) || c <= 0 || p <= 0) return null;
              const profit = p - c;
              const pct = (profit / c) * 100;
              const color = profit >= 0 ? "text-emerald-400" : "text-red-400";
              return (
                <div className="md:col-span-12">
                  <div className="flex items-center gap-3 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs">
                    <span className="text-slate-400">{t("products.profit_label")}</span>
                    <span className={`font-mono font-semibold ${color}`}>
                      ${profit.toFixed(2)} ({pct.toFixed(1)}%)
                    </span>
                  </div>
                </div>
              );
            })()}

            <div className="md:col-span-3">
              <label className="block text-sm text-slate-300 mb-1">{t("products.category_label")}</label>
              <select
                value={newCategoryId}
                onChange={(e) => setNewCategoryId(e.target.value)}
                className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
              >
                <option value="">{t("products.no_category")}</option>
                {categories
                  .filter((c) => c.isActive !== false)
                  .map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>

            {/* ✨ NUEVO: Dropdown de secciones */}
            {newCategoryId && newCategoryId !== "" && (
              <div className="md:col-span-3">
                <label className="block text-sm text-slate-300 mb-1">{t("products.subcategory_label")}</label>
                <select
                  value={newSectionId}
                  onChange={(e) => setNewSectionId(e.target.value)}
                  disabled={loadingSections}
                  className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500 disabled:opacity-50"
                >
                  <option value="">{t("products.no_section")}</option>
                  {newSections.map((s) => (
                    <option key={s.id} value={String(s.id)}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="md:col-span-2">
              <label className="block text-sm text-slate-300 mb-1">Orden</label>
              <input
                type="number"
                min="1"
                value={newSortOrder}
                onChange={(e) => setNewSortOrder(e.target.value)}
                className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
              />
            </div>

            <div className="md:col-span-12">
              <label className="block text-sm text-slate-300 mb-1">Descripción</label>
              <input
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
              />
            </div>

            <div className="md:col-span-12">
              {PLAN_LIMITS[plan].hasImages ? (
                <MultiImagePicker
                  label={t("products.images_label")}
                  value={newImages}
                  onChange={setNewImages}
                />
              ) : (
                <div className="rounded-xl border border-amber-800/40 bg-amber-950/20 px-4 py-3 text-sm text-amber-300">
                  Las imágenes por producto están disponibles desde el plan <strong>Profesional</strong>.
                </div>
              )}
            </div>

                        {/* ✨ MÓDULO 5: Destacado y disponibilidad */}
            <div className="md:col-span-12">
              <div className="flex gap-4">
                {PLAN_LIMITS[plan].hasFeatured && (
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newIsFeatured}
                    onChange={(e) => setNewIsFeatured(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-700 bg-slate-800 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="text-sm text-slate-300">{t("products.featured")}</span>
                </label>
                )}

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newIsAvailable}
                    onChange={(e) => setNewIsAvailable(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-700 bg-slate-800 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="text-sm text-slate-300">{t("products.available")}</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newIsOnSale}
                    onChange={(e) => setNewIsOnSale(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-700 bg-slate-800 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="text-sm text-slate-300">{t("products.on_sale")}</span>
                </label>
              </div>
            </div>

            {/* Unidad de venta + sabores (solo el cuadro completo si aplica) */}
            <div className="md:col-span-12 rounded-xl border border-slate-700/60 bg-slate-900/40 p-4 space-y-4">
              <div>
                <label className="block text-sm text-slate-300 mb-2">{t("products.sale_unit_label")}</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { value: "UNIT",   label: t("products.sale_unit_unit"),  hint: "1, 2, 3…" },
                    { value: "KG",     label: t("products.sale_unit_kilo"),    hint: "$/kg" },
                    { value: "G100",   label: t("products.sale_unit_100g"),    hint: "$/100g" },
                    { value: "DOCENA", label: t("products.sale_unit_dozen"),  hint: "$/doc" },
                  ].map(({ value, label, hint }) => {
                    const active = newSaleUnit === value;
                    return (
                      <button
                        type="button"
                        key={value}
                        onClick={() => setNewSaleUnit(value as any)}
                        className={`rounded-xl border px-3 py-2.5 text-left transition ${
                          active ? "border-indigo-500 bg-indigo-950/30 text-white" : "border-slate-700 bg-slate-800 text-slate-300 hover:border-slate-600"
                        }`}
                      >
                        <div className="text-sm font-medium">{label}</div>
                        <div className="text-[11px] text-slate-500">{hint}</div>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  {t("products.sale_unit_hint")}
                </p>
              </div>

              <div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newAllowFlavors}
                    onChange={(e) => setNewAllowFlavors(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-700 bg-slate-800 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="text-sm text-slate-300">{t("products.flavors_label")}</span>
                </label>

                {newAllowFlavors && (
                  <div className="mt-3 grid sm:grid-cols-2 gap-3 pl-6">
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">{t("products.flavor_count_label")}</label>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={newMaxFlavors}
                        onChange={(e) => setNewMaxFlavors(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                        className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Categorías permitidas <span className="text-slate-600">(vacío = todas)</span></label>
                      <div className="flex flex-wrap gap-1.5">
                        {flavorCategoriesAvailable.length === 0 ? (
                          <span className="text-xs text-slate-500">Cargá sabores con categoría desde Sabores.</span>
                        ) : flavorCategoriesAvailable.map((c) => {
                          const on = newFlavorCategories.includes(c);
                          return (
                            <button
                              type="button"
                              key={c}
                              onClick={() => setNewFlavorCategories(on ? newFlavorCategories.filter((x) => x !== c) : [...newFlavorCategories, c])}
                              className={`rounded-full border px-2.5 py-1 text-xs ${
                                on ? "border-indigo-500 bg-indigo-600 text-white" : "border-slate-700 bg-slate-800 text-slate-300 hover:border-slate-600"
                              }`}
                            >{c}</button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Grupos de variantes */}
            {variantGroupsList.length > 0 && (
              <div className="md:col-span-12">
                <label className="block text-sm text-slate-300 mb-2">{t("products.variant_groups")}</label>
                <div className="flex flex-wrap gap-2">
                  {variantGroupsList.map((g) => {
                    const on = newVariantGroupIds.includes(g.id);
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setNewVariantGroupIds(on ? newVariantGroupIds.filter((id) => id !== g.id) : [...newVariantGroupIds, g.id])}
                        className={`rounded-xl border px-3 py-2 text-sm text-left transition ${on ? "border-indigo-500 bg-indigo-950/30 text-white" : "border-slate-700 bg-slate-800 text-slate-300 hover:border-slate-600"}`}
                      >
                        <div className="font-medium">{g.name}</div>
                        <div className="text-[11px] text-slate-500">{g.required ? t("products.required") : "Opcional"} · {g.options.length} opciones</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ✨ MÓDULO 6: Modalidad de entrega */}
            <div className="md:col-span-12">
              <label className="block text-sm text-slate-300 mb-2">{t("products.delivery_modes")}</label>
              <div className="flex flex-wrap gap-4">
                {[
                  { value: "DELIVERY", label: t("products.delivery_home") },
                  { value: "PICKUP", label: t("products.delivery_pickup") },
                  { value: "DINE_IN", label: t("products.delivery_dinein") },
                ].map(({ value, label }) => (
                  <label key={value} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newDeliveryModes.includes(value)}
                      onChange={(e) => {
                        if (e.target.checked) setNewDeliveryModes([...newDeliveryModes, value]);
                        else setNewDeliveryModes(newDeliveryModes.filter((m) => m !== value));
                      }}
                      className="w-4 h-4 rounded border-slate-700 bg-slate-800 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="text-sm text-slate-300">{label}</span>
                  </label>
                ))}
              </div>
              <p className="mt-1 text-xs text-slate-500">{t("products.delivery_all_hint")}</p>
            </div>

            {/* Etiquetas */}
            <div className="md:col-span-12 space-y-3">
              <div>
                <label className="block text-sm text-slate-300 mb-2">{t("products.characteristics")}</label>
                <div className="flex flex-wrap gap-4">
                  {PRODUCT_LABELS.map(({ value, label }) => (
                    <label key={value} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newLabels.includes(value)}
                        onChange={(e) => {
                          if (e.target.checked) setNewLabels([...newLabels, value]);
                          else setNewLabels(newLabels.filter((l) => l !== value));
                        }}
                        className="w-4 h-4 rounded border-slate-700 bg-slate-800 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span className="text-sm text-slate-300">{label}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-sm text-slate-300 mb-2">{t("products.tags_label")}</label>
                <TagInput
                  value={newCustomLabels}
                  onChange={setNewCustomLabels}
                  suggestions={[
                    ...DEFAULT_CUSTOM_LABEL_SUGGESTIONS,
                    ...existingLabels.filter((l) => !PRODUCT_LABELS.some((s) => s.value === l)),
                  ].filter((l) => !newCustomLabels.includes(l))}
                  placeholder={t("products.tags_placeholder")}
                />
              </div>
            </div>

            <div className="md:col-span-12 flex flex-wrap gap-2">
              <button
                onClick={onCreate}
                disabled={loading || !newName.trim()}
                className="rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-4 py-2 text-sm font-medium text-white"
              >
                {loading ? t("products.creating") : t("products.create_btn")}
              </button>

              <button
                onClick={refresh}
                disabled={loading}
                className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm text-slate-200 hover:bg-slate-800 disabled:opacity-60"
              >
                Refrescar
              </button>
            </div>
          </div>
        </Card>}

        {/* variantes */}
        {view === "variants" && <Card><VariantsPanel onChange={refresh} /></Card>}

        {/* listas 2 columnas */}
        {view === "list" && <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-100">{t("products.active_section", { count: activeList.length })}</h2>
              <p className="text-xs text-slate-400">{t("products.reorder_hint")}</p>
            </div>

            {activeList.length === 0 ? (
              <p className="mt-3 text-sm text-slate-400">{t("products.no_active")}</p>
            ) : (
              <SortableList
                dragGroup="products-active"
                items={activeList}
                getId={(p) => p.id}
                className="mt-3 space-y-2"
                onReorder={(next) => persistProductOrder(next)}
                renderItem={({ item: p, draggableProps, handleProps }) => (
                  <ProductRow
                    key={p.id}
                    product={p}
                    categoryLabel={
                      p.categoryId == null
                        ? t("products.no_category")
                        : categoryNameById.get(p.categoryId) ?? `#${p.categoryId}`
                    }
                    editing={editingId === p.id}
                    onStartEdit={startEdit}
                    onCancelEdit={cancelEdit}
                    onToggle={toggleStatus}
                    onDelete={onDelete}
                    draggableProps={draggableProps}
                    handleProps={handleProps}
                  />
                )}
              />
            )}
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-100">{t("products.inactive_section", { count: inactiveList.length })}</h2>
              <p className="text-xs text-slate-400">{t("products.reorder_hint")}</p>
            </div>

            {inactiveList.length === 0 ? (
              <p className="mt-3 text-sm text-slate-400">{t("products.no_inactive")}</p>
            ) : (
              <SortableList
                dragGroup="products-inactive"
                items={inactiveList}
                getId={(p) => p.id}
                className="mt-3 space-y-2"
                onReorder={(next) => persistProductOrder(next)}
                renderItem={({ item: p, draggableProps, handleProps }) => (
                  <ProductRow
                    key={p.id}
                    product={p}
                    categoryLabel={
                      p.categoryId == null
                        ? t("products.no_category")
                        : categoryNameById.get(p.categoryId) ?? `#${p.categoryId}`
                    }
                    editing={editingId === p.id}
                    onStartEdit={startEdit}
                    onCancelEdit={cancelEdit}
                    onToggle={toggleStatus}
                    onDelete={onDelete}
                    draggableProps={draggableProps}
                    handleProps={handleProps}
                  />
                )}
              />
            )}
          </Card>
        </div>}
      </main>

      {/* ── Edit slide panel ── */}
      {editingId !== null && (
        <>
          <div className="anim-overlay fixed inset-0 z-40 bg-black/60 backdrop-blur-sm" onClick={cancelEdit} />
          <div className="anim-slide-in-right fixed inset-y-0 right-0 z-50 flex flex-col w-full sm:w-120 bg-slate-950 border-l border-slate-800 shadow-2xl">

            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">{t("products.edit_title")}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {products.find(p => p.id === editingId)?.name ?? `ID ${editingId}`}
                </p>
              </div>
              <button onClick={cancelEdit} className="text-slate-400 hover:text-white text-xl leading-none transition-colors">✕</button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">

              <div>
                <label className="block text-xs text-slate-400 mb-1">Nombre</label>
                <input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">{t("products.price_label")}</label>
                  <input type="number" min="0" step="any"
                    value={editPrice} onChange={(e) => setEditPrice(e.target.value)}
                    className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">{t("products.cost_label")}</label>
                  <input type="number" min="0" step="any"
                    value={editCost} onChange={(e) => setEditCost(e.target.value)} placeholder="Opcional"
                    className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <StockField value={editStock} onChange={setEditStock} saleUnit={editSaleUnit} compact />

              {(() => {
                const pv = Number(editPrice);
                const c = Number(editCost);
                if (!editPrice.trim() || !editCost.trim() || isNaN(pv) || isNaN(c) || c <= 0 || pv <= 0) return null;
                const profit = pv - c;
                const pct = (profit / c) * 100;
                return (
                  <div className="flex items-center gap-3 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs">
                    <span className="text-slate-400">{t("products.profit_label")}</span>
                    <span className={`font-mono font-semibold ${profit >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                      ${profit.toFixed(2)} ({pct.toFixed(1)}%)
                    </span>
                  </div>
                );
              })()}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">{t("products.category_label")}</label>
                  <select value={editCategoryId} onChange={(e) => setEditCategoryId(e.target.value)}
                    className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500">
                    <option value="">{t("products.no_category")}</option>
                    {categories.filter(c => c.isActive !== false).map(c => (
                      <option key={c.id} value={String(c.id)}>{c.name}</option>
                    ))}
                  </select>
                </div>
                {editCategoryId && (
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">{t("products.subcategory_label")}</label>
                    <select value={editSectionId} onChange={(e) => setEditSectionId(e.target.value)} disabled={loadingSections}
                      className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500 disabled:opacity-50">
                      <option value="">{t("products.no_section")}</option>
                      {editSections.map(s => <option key={s.id} value={String(s.id)}>{s.name}</option>)}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Orden</label>
                <input type="number" min="1"
                  value={editSortOrder} onChange={(e) => setEditSortOrder(e.target.value)}
                  className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Descripción</label>
                <input
                  value={editDescription} onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                />
              </div>

              {PLAN_LIMITS[plan].hasImages ? (
                <MultiImagePicker
                  label={t("products.images_label")}
                  value={editImages}
                  onChange={setEditImages}
                />
              ) : (
                <div className="rounded-xl border border-amber-800/40 bg-amber-950/20 px-4 py-3 text-sm text-amber-300">
                  Las imágenes por producto están disponibles desde el plan <strong>Profesional</strong>.
                </div>
              )}

              <div className="flex flex-wrap gap-4 pt-1">
                {PLAN_LIMITS[plan].hasFeatured && (
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={editIsFeatured} onChange={(e) => setEditIsFeatured(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-700 bg-slate-800 text-indigo-600 focus:ring-indigo-500" />
                  <span className="text-sm text-slate-300">⭐ Destacado</span>
                </label>
                )}
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={editIsAvailable} onChange={(e) => setEditIsAvailable(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-700 bg-slate-800 text-indigo-600 focus:ring-indigo-500" />
                  <span className="text-sm text-slate-300">{t("products.available")}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={editIsOnSale} onChange={(e) => setEditIsOnSale(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-700 bg-slate-800 text-indigo-600 focus:ring-indigo-500" />
                  <span className="text-sm text-slate-300">{t("products.on_sale")}</span>
                </label>
              </div>

              <div className="rounded-xl border border-slate-700/60 bg-slate-900/40 p-4 space-y-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-2">{t("products.sale_unit_label")}</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { value: "UNIT",   label: t("products.sale_unit_unit"),  hint: "1, 2, 3…" },
                      { value: "KG",     label: t("products.sale_unit_kilo"),    hint: "$/kg" },
                      { value: "G100",   label: t("products.sale_unit_100g"),    hint: "$/100g" },
                      { value: "DOCENA", label: t("products.sale_unit_dozen"),  hint: "$/doc" },
                    ].map(({ value, label, hint }) => {
                      const active = editSaleUnit === value;
                      return (
                        <button
                          type="button"
                          key={value}
                          onClick={() => setEditSaleUnit(value as any)}
                          className={`rounded-xl border px-3 py-2.5 text-left transition ${
                            active ? "border-indigo-500 bg-indigo-950/30 text-white" : "border-slate-700 bg-slate-800 text-slate-300 hover:border-slate-600"
                          }`}
                        >
                          <div className="text-sm font-medium">{label}</div>
                          <div className="text-[11px] text-slate-500">{hint}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editAllowFlavors}
                      onChange={(e) => setEditAllowFlavors(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-700 bg-slate-800 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="text-sm text-slate-300">{t("products.flavors_label")}</span>
                  </label>
                  {editAllowFlavors && (
                    <div className="mt-3 grid sm:grid-cols-2 gap-3 pl-6">
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">{t("products.flavor_count_label")}</label>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={editMaxFlavors}
                          onChange={(e) => setEditMaxFlavors(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                          className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">Categorías permitidas <span className="text-slate-600">(vacío = todas)</span></label>
                        <div className="flex flex-wrap gap-1.5">
                          {flavorCategoriesAvailable.length === 0 ? (
                            <span className="text-xs text-slate-500">Cargá sabores con categoría desde Sabores.</span>
                          ) : flavorCategoriesAvailable.map((c) => {
                            const on = editFlavorCategories.includes(c);
                            return (
                              <button
                                type="button"
                                key={c}
                                onClick={() => setEditFlavorCategories(on ? editFlavorCategories.filter((x) => x !== c) : [...editFlavorCategories, c])}
                                className={`rounded-full border px-2.5 py-1 text-xs ${
                                  on ? "border-indigo-500 bg-indigo-600 text-white" : "border-slate-700 bg-slate-800 text-slate-300 hover:border-slate-600"
                                }`}
                              >{c}</button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Grupos de variantes */}
              {variantGroupsList.length > 0 && (
                <div>
                  <label className="block text-xs text-slate-400 mb-2">{t("products.variant_groups")}</label>
                  <div className="flex flex-wrap gap-2">
                    {variantGroupsList.map((g) => {
                      const on = editVariantGroupIds.includes(g.id);
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setEditVariantGroupIds(on ? editVariantGroupIds.filter((id) => id !== g.id) : [...editVariantGroupIds, g.id])}
                          className={`rounded-xl border px-3 py-2 text-sm text-left transition ${on ? "border-indigo-500 bg-indigo-950/30 text-white" : "border-slate-700 bg-slate-800 text-slate-300 hover:border-slate-600"}`}
                        >
                          <div className="font-medium">{g.name}</div>
                          <div className="text-[11px] text-slate-500">{g.required ? t("products.required") : "Opcional"} · {g.options.length} opciones</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs text-slate-400 mb-2">{t("products.delivery_modes")}</label>
                <div className="flex flex-wrap gap-4">
                  {[
                    { value: "DELIVERY", label: t("products.delivery_home") },
                    { value: "PICKUP",   label: t("products.delivery_pickup") },
                    { value: "DINE_IN",  label: t("products.delivery_dinein") },
                  ].map(({ value, label }) => (
                    <label key={value} className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={editDeliveryModes.includes(value)}
                        onChange={(e) => {
                          if (e.target.checked) setEditDeliveryModes([...editDeliveryModes, value]);
                          else setEditDeliveryModes(editDeliveryModes.filter(m => m !== value));
                        }}
                        className="w-4 h-4 rounded border-slate-700 bg-slate-800 text-indigo-600 focus:ring-indigo-500" />
                      <span className="text-sm text-slate-300">{label}</span>
                    </label>
                  ))}
                </div>
                <p className="mt-1 text-xs text-slate-500">{t("products.delivery_all_hint")}</p>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-2">Características del producto</label>
                  <div className="flex flex-wrap gap-4">
                    {PRODUCT_LABELS.map(({ value, label }) => (
                      <label key={value} className="flex items-center gap-2 cursor-pointer">
                        <input type="checkbox" checked={editLabels.includes(value)}
                          onChange={(e) => {
                            if (e.target.checked) setEditLabels([...editLabels, value]);
                            else setEditLabels(editLabels.filter((l) => l !== value));
                          }}
                          className="w-4 h-4 rounded border-slate-700 bg-slate-800 text-indigo-600 focus:ring-indigo-500" />
                        <span className="text-sm text-slate-300">{label}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-2">Etiquetas personalizadas</label>
                  <TagInput
                    value={editCustomLabels}
                    onChange={setEditCustomLabels}
                    suggestions={[
                      ...DEFAULT_CUSTOM_LABEL_SUGGESTIONS,
                      ...existingLabels.filter((l) => !PRODUCT_LABELS.some((s) => s.value === l)),
                    ].filter((l) => !editCustomLabels.includes(l))}
                    placeholder={t("products.tags_placeholder")}
                  />
                </div>
              </div>

            </div>

            {/* Footer */}
            <div className="px-5 py-4 border-t border-slate-800 flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500">ID <span className="font-mono text-slate-300">{editingId}</span></span>
              <div className="flex gap-2">
                <button onClick={cancelEdit}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm text-slate-200 hover:bg-slate-800">
                  {t("common.cancel")}
                </button>
                <button onClick={() => saveEdit(editingId!)} disabled={loading}
                  className="rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-4 py-2 text-sm font-medium text-white">
                  {loading ? t("common.saving") : t("common.save")}
                </button>
              </div>
            </div>

          </div>
        </>
      )}

    </PageShell>
  );
}

// Default suggestions for the custom TagInput (marketing/highlight labels)
const DEFAULT_CUSTOM_LABEL_SUGGESTIONS = [
  "chef",
  "popular",
  "compartir",
  "infantil",
];


function ProductRow({
  product: p,
  categoryLabel,
  editing,
  onStartEdit,
  onCancelEdit,
  onToggle,
  onDelete,
  draggableProps,
  handleProps,
}: {
  product: Product;
  categoryLabel: string;
  editing: boolean;
  onStartEdit: (p: Product) => void;
  onCancelEdit: () => void;
  onToggle: (p: Product) => void;
  onDelete: (p: Product) => void;
  draggableProps: React.HTMLAttributes<HTMLElement>;
  handleProps: React.HTMLAttributes<HTMLElement>;
}) {
  const badge =
    p.status === "ACTIVE"
      ? "border-emerald-800 bg-emerald-950/40 text-emerald-200"
      : "border-slate-700 bg-slate-900 text-slate-300";

  const imgSrc = p.imageUrl ? resolveMediaUrl(p.imageUrl) : null;

  return (
    <div {...draggableProps} className={`rounded-2xl border transition-colors ${
      editing ? "border-indigo-500/40 bg-slate-900/80" : "border-slate-800 bg-slate-950/40"
    }`}>
      <div className="flex items-start gap-3 p-4">
        <span {...handleProps} className="mt-1 text-slate-600 cursor-grab hover:text-slate-400 shrink-0 text-lg leading-none">≡</span>

        {imgSrc ? (
          <img
            src={imgSrc}
            alt={p.name}
            className="h-12 w-12 rounded-xl object-cover border border-slate-800 shrink-0"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="h-12 w-12 rounded-xl border border-slate-800 bg-slate-900/40 shrink-0" />
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-slate-100 truncate">{p.name}</span>
            <span className={`text-xs px-2 py-0.5 rounded-full border ${badge}`}>{p.status}</span>
          </div>

          <div className="mt-1 text-xs text-slate-500 flex flex-wrap gap-3">
            <span>
              Precio:{" "}
              <span className="font-mono text-slate-400">
                {p.price == null ? "-" : `$${p.price}`}
                {(() => {
                  const u = (p as any).saleUnit;
                  if (u === "KG") return "/kg";
                  if (u === "G100") return "/100g";
                  if (u === "DOCENA") return "/doc";
                  return "";
                })()}
              </span>
            </span>
            {(() => {
              const u = (p as any).saleUnit;
              if (u && u !== "UNIT") {
                return (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-700/60 bg-emerald-950/40 text-emerald-300 px-2 py-0.5 text-xs font-semibold">
                    {u === "KG" ? "⚖️ Por kilo" : u === "G100" ? "⚖️ Por 100g" : "📦 Por docena"}
                  </span>
                );
              }
              return null;
            })()}
            {(() => {
              const st = parseStock((p as any).stock);
              return <StockBadge stock={st} saleUnit={(p as any).saleUnit} formatted={st === null ? "" : formatStock(st, (p as any).saleUnit)} />;
            })()}
            {(p as any).allowFlavorSelection && (
              <span className="inline-flex items-center gap-1 rounded-full border border-violet-700/60 bg-violet-950/40 text-violet-300 px-2 py-0.5 text-xs font-semibold">
                🍦 {(p as any).maxFlavors ?? 1} sabores
              </span>
            )}
            {(p as any).cost != null && (
              <span>
                Costo:{" "}
                <span className="font-mono text-slate-400">${(p as any).cost}</span>
              </span>
            )}
            {p.price != null && (p as any).cost != null && (p as any).cost > 0 && (
              <span>
                Ganancia:{" "}
                <span className={`font-mono font-semibold ${Number(p.price) - Number((p as any).cost) >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                  ${(Number(p.price) - Number((p as any).cost)).toFixed(2)}{" "}
                  ({(((Number(p.price) - Number((p as any).cost)) / Number((p as any).cost)) * 100).toFixed(1)}%)
                </span>
              </span>
            )}
            <span>Cat: <span className="font-mono text-slate-400">{categoryLabel}</span></span>
            <span>ID: <span className="font-mono text-slate-400">{p.id}</span></span>
          </div>

          <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-slate-800/40">
            <button
              onClick={() => editing ? onCancelEdit() : onStartEdit(p)}
              className={`h-9 px-4 rounded-xl border text-sm font-medium transition-all ${
                editing
                  ? "border-indigo-700 bg-indigo-900/40 text-indigo-300 hover:bg-indigo-900/60"
                  : "border-slate-700 bg-slate-900/60 text-slate-200 hover:bg-slate-800 hover:border-slate-600"
              }`}
            >
              {editing ? "✕ Cancelar" : "✏️ Editar"}
            </button>
            {!editing && (
              <>
                <button
                  onClick={() => onToggle(p)}
                  className={`h-9 px-4 rounded-xl border text-sm transition-all ${
                    p.status === "ACTIVE"
                      ? "border-amber-800/60 bg-amber-950/30 text-amber-300 hover:bg-amber-950/60"
                      : "border-emerald-800/60 bg-emerald-950/30 text-emerald-300 hover:bg-emerald-950/60"
                  }`}
                >
                  {p.status === "ACTIVE" ? "⏸ Desactivar" : "▶ Activar"}
                </button>
                <button
                  onClick={() => onDelete(p)}
                  className="h-9 px-4 rounded-xl border border-red-800/60 bg-red-950/30 text-sm text-red-300 hover:bg-red-950/60 transition-all ml-auto"
                >
                  🗑️ Eliminar
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
