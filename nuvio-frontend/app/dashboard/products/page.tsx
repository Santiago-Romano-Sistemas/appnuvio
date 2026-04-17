"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { PageShell } from "@/components/layout/PageShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/Card";
import { SortableList } from "@/components/ui/SortableList";

import { resolveMediaUrl } from "@/lib/media";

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
  PLAN_LIMITS,
  type PlanType,
} from "@/lib/api";

import Swal from "sweetalert2";
import withReactContent from "sweetalert2-react-content";
import { notify } from "@/lib/notify";
import { ImagePicker } from "@/components/ui/ImagePicker";
import { TagInput } from "@/components/ui/TagInput";

const MySwal = withReactContent(Swal);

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

  const [user, setUser] = useState<StoredUser | null>(null);
  const [plan, setPlan] = useState<PlanType>("BASICO");

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [view, setView] = useState<"create" | "list">("create");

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
  const [newCategoryId, setNewCategoryId] = useState<string>("");
  const [newSectionId, setNewSectionId] = useState<string>(""); // ✨ NUEVO
  const [newDescription, setNewDescription] = useState<string>("");
  const [newSortOrder, setNewSortOrder] = useState<string>("1");
  const [newImageUrl, setNewImageUrl] = useState<string>("");

  // ✨ NUEVO: Secciones para editar
  const [editSections, setEditSections] = useState<Section[]>([]);

  // edición (inline)
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editPrice, setEditPrice] = useState<string>("");
  const [editCost, setEditCost] = useState<string>("");
  const [editCategoryId, setEditCategoryId] = useState<string>("");
  const [editSectionId, setEditSectionId] = useState<string>(""); // ✨ NUEVO
  const [editDescription, setEditDescription] = useState<string>("");
  const [editSortOrder, setEditSortOrder] = useState<string>("0");
  const [editImageUrl, setEditImageUrl] = useState<string>("");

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

  const [editDeliveryModes, setEditDeliveryModes] = useState<string[]>([]);
  const [editIsOnSale, setEditIsOnSale] = useState(false);
  const [editLabels, setEditLabels] = useState<string[]>([]);
  const [editCustomLabels, setEditCustomLabels] = useState<string[]>([]);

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
        categoryId: catId,
        sectionId: secId,
        description: newDescription.trim() ? newDescription.trim() : null,
        sortOrder: sortOrderNum,
        imageUrl: newImageUrl.trim() ? newImageUrl.trim() : null,
        isFeatured: newIsFeatured,
        isAvailable: newIsAvailable,
        deliveryModes: newDeliveryModes,
        isOnSale: newIsOnSale,
        labels: [...newLabels, ...newCustomLabels],
      } as any);

      setNewName("");
      setNewPrice("");
      setNewCost("");
      setNewCategoryId("");
      setNewSectionId("");
      setNewDescription("");
      setNewSortOrder("0");
      setNewImageUrl("");
      setNewIsFeatured(false);
      setNewIsAvailable(true);
      setNewDeliveryModes([]);
      setNewIsOnSale(false);
      setNewLabels([]);
      setNewCustomLabels([]);

      notify.success("Producto creado ✅");
      await refresh();
    } catch (e: any) {
      console.error(e);
      const msg = e?.message || "No se pudo crear el producto.";
      setError(msg);
      notify.error(msg);
    } finally {
      setLoading(false);
    }
  }

  async function startEdit(p: Product) {
    if (p.status === "ACTIVE") {
      const res = await MySwal.fire({
        title: "¿Desactivar mientras editás?",
        text: "Se recomienda desactivar el producto para que los clientes no vean datos desactualizados durante la edición.",
        icon: "question",
        showCancelButton: true,
        confirmButtonText: "Desactivar y editar",
        cancelButtonText: "Editar sin desactivar",
        confirmButtonColor: "#6366f1",
      });
      if (res.isConfirmed) {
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
    setEditCategoryId(p.categoryId == null ? "" : String(p.categoryId));
    setEditSectionId((p as any).sectionId == null ? "" : String((p as any).sectionId));
    setEditDescription(p.description ?? "");
    setEditSortOrder(p.sortOrder == null ? "1" : String(p.sortOrder));
    setEditImageUrl((p.imageUrl as any) ?? "");
    setEditIsFeatured((p as any).isFeatured ?? false);
    setEditIsAvailable((p as any).isAvailable ?? true);
    setEditDeliveryModes((p as any).deliveryModes ?? []);
    setEditIsOnSale((p as any).isOnSale ?? false);
    const allLabels: string[] = (p as any).labels ?? [];
    const systemValues = PRODUCT_LABELS.map((l) => l.value);
    setEditLabels(allLabels.filter((l) => systemValues.includes(l)));
    setEditCustomLabels(allLabels.filter((l) => !systemValues.includes(l)));
  }

  function cancelEdit() {
    setEditingId(null);
    setEditName("");
    setEditPrice("");
    setEditCost("");
    setEditCategoryId("");
    setEditSectionId(""); // ✨ NUEVO
    setEditDescription("");
    setEditSortOrder("0");
    setEditImageUrl("");

    setEditIsFeatured(false);
    setEditIsAvailable(true);
    setEditDeliveryModes([]);
    setEditIsOnSale(false);
    setEditLabels([]);
    setEditCustomLabels([]);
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
        categoryId: catId,
        sectionId: secId,
        description: editDescription.trim() ? editDescription.trim() : null,
        sortOrder: sortOrderNum,
        imageUrl: editImageUrl.trim() ? editImageUrl.trim() : null,
        isFeatured: editIsFeatured,
        isAvailable: editIsAvailable,
        deliveryModes: editDeliveryModes,
        isOnSale: editIsOnSale,
        labels: [...editLabels, ...editCustomLabels],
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

      notify.success(next === "ACTIVE" ? "Producto activado ✅" : "Producto desactivado ✅");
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
    const res = await MySwal.fire({
      title: "¿Eliminar producto definitivamente?",
      text: "Esto lo borra de la base de datos (no se puede deshacer).",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Sí, eliminar",
      cancelButtonText: "Cancelar",
    });

    if (!res.isConfirmed) return;

    try {
      setLoading(true);
      setError(null);

      await deleteProduct(p.id);

      setProducts((prev) => prev.filter((x) => x.id !== p.id));

      notify.success("Producto eliminado ✅");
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
      notify.success("Orden actualizado ✅");
      await refresh();
    } catch (e: any) {
      notify.error(e?.message || "No se pudo guardar el orden");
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
      notify.error(e?.message || "No se pudo exportar");
    }
  }

  if (!user) return null;

  return (
    <PageShell>
      <PageHeader
        title="Productos"
        subtitle="Creá, editá, activá/desactivá, reordená y eliminá productos."
        user={{ name: user.name, email: user.email }}
        onLogout={handleLogout}
      />

      <main className="space-y-6">
        {/* top bar */}
        <div className="space-y-2">
          {/* Fila 1: botones de acción */}
          <div className="flex items-center gap-2 flex-wrap">
            <Link href="/dashboard" className="inline-flex items-center gap-2 rounded-xl border border-slate-700/60 bg-slate-900/60 px-3 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:border-slate-500 hover:text-slate-100 transition-all">
              🏠 <span className="hidden sm:inline">Volver al </span>Dashboard
            </Link>

            <Link href="/dashboard/products/import">
              <button className="px-3 py-2 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700">
                📥 <span className="hidden sm:inline">Importar </span>Excel
              </button>
            </Link>

            <button
              onClick={handleExportExcel}
              className="px-3 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
            >
              📤 <span className="hidden sm:inline">Exportar </span>Excel
            </button>
          </div>

          {/* Fila 2: búsqueda y filtro */}
          <div className="flex items-center gap-2">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar producto..."
              className="flex-1 min-w-0 rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="shrink-0 rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
            >
              <option value="ALL">Todos</option>
              <option value="ACTIVE">Activos</option>
              <option value="INACTIVE">Inactivos</option>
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
            <div className="text-xs text-slate-400">Total</div>
            <div className="text-2xl font-semibold text-slate-100">{products.length}</div>
          </Card>
          <Card>
            <div className="text-xs text-slate-400">Activos</div>
            <div className="text-2xl font-semibold text-slate-100">{activeCount}</div>
          </Card>
          <Card>
            <div className="text-xs text-slate-400">Inactivos</div>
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
            + Nuevo producto
          </button>
          <button
            onClick={() => setView("list")}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              view === "list"
                ? "bg-indigo-600 text-white"
                : "border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
            }`}
          >
            📋 Ver lista ({activeCount + inactiveCount})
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
              <label className="block text-sm text-slate-300 mb-1">Precio de venta</label>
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
              <label className="block text-sm text-slate-300 mb-1">Costo</label>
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
                    <span className="text-slate-400">Ganancia:</span>
                    <span className={`font-mono font-semibold ${color}`}>
                      ${profit.toFixed(2)} ({pct.toFixed(1)}%)
                    </span>
                  </div>
                </div>
              );
            })()}

            <div className="md:col-span-3">
              <label className="block text-sm text-slate-300 mb-1">Categoría</label>
              <select
                value={newCategoryId}
                onChange={(e) => setNewCategoryId(e.target.value)}
                className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
              >
                <option value="">(sin categoría)</option>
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
                <label className="block text-sm text-slate-300 mb-1">Subcategoría</label>
                <select
                  value={newSectionId}
                  onChange={(e) => setNewSectionId(e.target.value)}
                  disabled={loadingSections}
                  className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500 disabled:opacity-50"
                >
                  <option value="">(sin sección)</option>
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
                <ImagePicker
                  label="Imagen del producto (opcional)"
                  value={newImageUrl}
                  onChange={setNewImageUrl}
                  hint="Recomendado: 400×400px, formato cuadrado, menos de 1MB (JPG o PNG)."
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
                  <span className="text-sm text-slate-300">⭐ Producto destacado</span>
                </label>
                )}

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newIsAvailable}
                    onChange={(e) => setNewIsAvailable(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-700 bg-slate-800 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="text-sm text-slate-300">✅ Disponible</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newIsOnSale}
                    onChange={(e) => setNewIsOnSale(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-700 bg-slate-800 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="text-sm text-slate-300">🔥 En oferta</span>
                </label>
              </div>
            </div>

            {/* ✨ MÓDULO 6: Modalidad de entrega */}
            <div className="md:col-span-12">
              <label className="block text-sm text-slate-300 mb-2">Modalidad de entrega</label>
              <div className="flex flex-wrap gap-4">
                {[
                  { value: "DELIVERY", label: "🚗 Envío a domicilio" },
                  { value: "PICKUP", label: "🏃 Retiro en el local" },
                  { value: "DINE_IN", label: "🍽️ Consumir en el local" },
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
              <p className="mt-1 text-xs text-slate-500">Sin selección = disponible en todas las modalidades.</p>
            </div>

            {/* Etiquetas */}
            <div className="md:col-span-12 space-y-3">
              <div>
                <label className="block text-sm text-slate-300 mb-2">Características del producto</label>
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
                <label className="block text-sm text-slate-300 mb-2">Etiquetas personalizadas</label>
                <TagInput
                  value={newCustomLabels}
                  onChange={setNewCustomLabels}
                  suggestions={[
                    ...DEFAULT_CUSTOM_LABEL_SUGGESTIONS,
                    ...existingLabels.filter((l) => !PRODUCT_LABELS.some((s) => s.value === l)),
                  ].filter((l) => !newCustomLabels.includes(l))}
                  placeholder="Ej: Sin gluten, Para compartir, Especial del día..."
                />
              </div>
            </div>

            <div className="md:col-span-12 flex flex-wrap gap-2">
              <button
                onClick={onCreate}
                disabled={loading || !newName.trim()}
                className="rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-4 py-2 text-sm font-medium text-white"
              >
                {loading ? "Procesando..." : "Crear producto"}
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

        {/* listas 2 columnas */}
        {view === "list" && <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-100">Activos ({activeList.length})</h2>
              <p className="text-xs text-slate-400">Arrastrá "≡" para reordenar.</p>
            </div>

            {activeList.length === 0 ? (
              <p className="mt-3 text-sm text-slate-400">No hay productos activos.</p>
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
                        ? "(sin categoría)"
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
              <h2 className="text-sm font-semibold text-slate-100">Inactivos ({inactiveList.length})</h2>
              <p className="text-xs text-slate-400">Arrastrá "≡" para reordenar.</p>
            </div>

            {inactiveList.length === 0 ? (
              <p className="mt-3 text-sm text-slate-400">No hay productos inactivos.</p>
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
                        ? "(sin categoría)"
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
          <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm" onClick={cancelEdit} />
          <div className="fixed inset-y-0 right-0 z-50 flex flex-col w-full sm:w-120 -slate-950 border-l border-slate-800 shadow-2xl">

            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">Editar Producto</h2>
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
                  <label className="block text-xs text-slate-400 mb-1">Precio de venta</label>
                  <input type="number" min="0" step="any"
                    value={editPrice} onChange={(e) => setEditPrice(e.target.value)}
                    className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Costo</label>
                  <input type="number" min="0" step="any"
                    value={editCost} onChange={(e) => setEditCost(e.target.value)} placeholder="Opcional"
                    className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {(() => {
                const pv = Number(editPrice);
                const c = Number(editCost);
                if (!editPrice.trim() || !editCost.trim() || isNaN(pv) || isNaN(c) || c <= 0 || pv <= 0) return null;
                const profit = pv - c;
                const pct = (profit / c) * 100;
                return (
                  <div className="flex items-center gap-3 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs">
                    <span className="text-slate-400">Ganancia:</span>
                    <span className={`font-mono font-semibold ${profit >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                      ${profit.toFixed(2)} ({pct.toFixed(1)}%)
                    </span>
                  </div>
                );
              })()}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Categoría</label>
                  <select value={editCategoryId} onChange={(e) => setEditCategoryId(e.target.value)}
                    className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500">
                    <option value="">(sin categoría)</option>
                    {categories.filter(c => c.isActive !== false).map(c => (
                      <option key={c.id} value={String(c.id)}>{c.name}</option>
                    ))}
                  </select>
                </div>
                {editCategoryId && (
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Subcategoría</label>
                    <select value={editSectionId} onChange={(e) => setEditSectionId(e.target.value)} disabled={loadingSections}
                      className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500 disabled:opacity-50">
                      <option value="">(sin sección)</option>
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
                <ImagePicker
                  label="Imagen del producto"
                  value={editImageUrl}
                  onChange={setEditImageUrl}
                  hint="Recomendado: 400×400px, formato cuadrado, menos de 1MB (JPG o PNG)."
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
                  <span className="text-sm text-slate-300">✅ Disponible</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={editIsOnSale} onChange={(e) => setEditIsOnSale(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-700 bg-slate-800 text-indigo-600 focus:ring-indigo-500" />
                  <span className="text-sm text-slate-300">🔥 En oferta</span>
                </label>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-2">Modalidad de entrega</label>
                <div className="flex flex-wrap gap-4">
                  {DELIVERY_MODES.map(({ value, label }) => (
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
                <p className="mt-1 text-xs text-slate-500">Sin selección = todas las modalidades.</p>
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
                    placeholder="Ej: Sin gluten, Para compartir, Especial del día..."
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
                  Cancelar
                </button>
                <button onClick={() => saveEdit(editingId!)} disabled={loading}
                  className="rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-4 py-2 text-sm font-medium text-white">
                  {loading ? "Guardando..." : "Guardar"}
                </button>
              </div>
            </div>

          </div>
        </>
      )}

    </PageShell>
  );
}

// System labels — shown as checkboxes (health/diet characteristics)
const PRODUCT_LABELS = [
  { value: "vegetariano",  label: "🥦 Vegetariano" },
  { value: "vegano",       label: "🌱 Vegano" },
  { value: "sin_tacc",     label: "🌾 Sin TACC" },
  { value: "sin_lactosa",  label: "🥛 Sin lactosa" },
  { value: "picante",      label: "🌶️ Picante" },
  { value: "nuevo",        label: "✨ Nuevo" },
];

// Default suggestions for the custom TagInput (marketing/highlight labels)
const DEFAULT_CUSTOM_LABEL_SUGGESTIONS = [
  "chef",
  "popular",
  "compartir",
  "infantil",
];

const DELIVERY_MODES = [
  { value: "DELIVERY", label: "🚗 Envío a domicilio" },
  { value: "PICKUP",   label: "🏃 Retiro en el local" },
  { value: "DINE_IN",  label: "🍽️ Consumir en el local" },
] as const;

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
              <span className="font-mono text-slate-400">{p.price == null ? "-" : `$${p.price}`}</span>
            </span>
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
