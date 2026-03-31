"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Card } from "@/components/ui/Card";
import { PageShell } from "@/components/layout/PageShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { SortableList } from "@/components/ui/SortableList";
import { ImagePicker } from "@/components/ui/ImagePicker";

import { resolveMediaUrl } from "@/lib/media";

import { ManageSectionsModal } from "@/components/modals/ManageSectionsModal";

import {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  type Category,
  listProducts,
} from "@/lib/api";

import Swal from "sweetalert2";
import withReactContent from "sweetalert2-react-content";
import { notify } from "@/lib/notify";

const MySwal = withReactContent(Swal);

type StoredUser = { name: string; email: string; role?: string };
type StatusFilter = "ALL" | "ACTIVE" | "INACTIVE";

export default function CategoriesPage() {
  const router = useRouter();

  const [user, setUser] = useState<StoredUser | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [catProductCount, setCatProductCount] = useState<Record<number, number>>({});

  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // filtros
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");

  // crear
  const [newName, setNewName] = useState("");
  const [newSortOrder, setNewSortOrder] = useState("1");
  const [newImageUrl, setNewImageUrl] = useState("");
  const [view, setView] = useState<"create" | "list">("create");

  // editar categoría (slide panel)
  const [editingCatId, setEditingCatId] = useState<number | null>(null);
  const [editCatName, setEditCatName] = useState("");
  const [editCatSortOrder, setEditCatSortOrder] = useState("1");
  const [editCatImageUrl, setEditCatImageUrl] = useState("");

  // modal de secciones
  const [sectionsModalOpen, setSectionsModalOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);

  function openSectionsModal(category: Category) {
    setSelectedCategory(category);
    setSectionsModalOpen(true);
  }

  function closeSectionsModal() {
    setSectionsModalOpen(false);
    setSelectedCategory(null);
  }

  useEffect(() => {
    if (typeof window === "undefined") return;

    const raw = localStorage.getItem("nuvio_user");
    if (!raw) return router.replace("/login");

    try {
      const u = JSON.parse(raw);
      setUser({ name: u.name, email: u.email, role: u.role });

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

  async function refresh() {
    try {
      setLoading(true);
      setErr(null);

      const data = await listCategories();
      setCategories(data.categories ?? []);

      const prods = await listProducts();
      const map: Record<number, number> = {};
      (prods.products ?? []).forEach((p: any) => {
        if (p.categoryId != null) map[p.categoryId] = (map[p.categoryId] ?? 0) + 1;
      });
      setCatProductCount(map);
    } catch (e: any) {
      const msg = e?.message || "No se pudieron cargar las categorías";
      setErr(msg);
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

  const filtered = useMemo(() => {
    const qq = q.trim().toLowerCase();

    return [...categories]
      .filter((c) => {
        if (statusFilter === "ALL") return true;
        if (statusFilter === "ACTIVE") return !!c.isActive;
        return !c.isActive;
      })
      .filter((c) => (qq ? c.name.toLowerCase().includes(qq) : true))
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.id - b.id);
  }, [categories, q, statusFilter]);

  const activeList = useMemo(() => filtered.filter((c) => c.isActive), [filtered]);
  const inactiveList = useMemo(() => filtered.filter((c) => !c.isActive), [filtered]);

  const activeCount = useMemo(() => categories.filter((c) => c.isActive).length, [categories]);
  const inactiveCount = useMemo(() => categories.filter((c) => !c.isActive).length, [categories]);

  async function onCreate() {
    const name = newName.trim();
    if (!name) return;

    const sortOrderNum = Number(newSortOrder);
    if (Number.isNaN(sortOrderNum)) return notify.error("El orden debe ser un número.");

    try {
      setLoading(true);
      setErr(null);

      await createCategory({
        name,
        sortOrder: sortOrderNum,
        imageUrl: newImageUrl.trim() ? newImageUrl.trim() : null,
      } as any);

      setNewName("");
      setNewSortOrder("1");
      setNewImageUrl("");

      notify.success("Categoría creada ✅");
      await refresh();
    } catch (e: any) {
      const msg = e?.message || "Error creando categoría.";
      setErr(msg);
      notify.error(msg);
    } finally {
      setLoading(false);
    }
  }

  async function onPatch(
    id: number,
    patch: Partial<Pick<Category, "name" | "imageUrl" | "sortOrder" | "isActive">>
  ) {
    try {
      setErr(null);
      const updated = await updateCategory(id, patch);
      setCategories((prev) => prev.map((c) => (c.id === id ? updated : c)));
      notify.success("Categoría actualizada ✅");
    } catch (e: any) {
      const msg = e?.message || "Error actualizando categoría.";
      setErr(msg);
      notify.error(msg);
    }
  }

  async function startCatEdit(cat: Category) {
    if (cat.isActive) {
      const res = await MySwal.fire({
        title: "¿Desactivar mientras editás?",
        text: "Se recomienda desactivar la categoría para que los clientes no vean datos desactualizados durante la edición.",
        icon: "question",
        showCancelButton: true,
        confirmButtonText: "Desactivar y editar",
        cancelButtonText: "Editar sin desactivar",
        confirmButtonColor: "#6366f1",
      });
      if (res.isConfirmed) {
        try {
          await updateCategory(cat.id, { isActive: false });
          setCategories((prev) => prev.map((c) => c.id === cat.id ? { ...c, isActive: false } : c));
        } catch {
          notify.error("No se pudo desactivar la categoría");
        }
      }
    }

    setEditingCatId(cat.id);
    setEditCatName(cat.name);
    setEditCatSortOrder(String(cat.sortOrder ?? 1));
    setEditCatImageUrl(cat.imageUrl ?? "");
  }

  function cancelCatEdit() {
    setEditingCatId(null);
    setEditCatName("");
    setEditCatSortOrder("1");
    setEditCatImageUrl("");
  }

  async function saveCatEdit() {
    if (!editingCatId) return;
    const name = editCatName.trim();
    if (!name) return notify.error("El nombre no puede quedar vacío.");
    const sortOrderNum = Number(editCatSortOrder);
    if (Number.isNaN(sortOrderNum)) return notify.error("El orden debe ser un número.");
    await onPatch(editingCatId, {
      name,
      sortOrder: sortOrderNum,
      imageUrl: editCatImageUrl.trim() ? editCatImageUrl.trim() : null,
    });
    cancelCatEdit();
  }

  async function onToggle(cat: Category) {
    await onPatch(cat.id, { isActive: !cat.isActive });
  }

  async function onDelete(cat: Category) {
    const count = catProductCount[cat.id] ?? 0;

    const result = await MySwal.fire({
      title: "¿Eliminar categoría definitivamente?",
      html:
        count > 0
          ? `Esta categoría tiene <b>${count}</b> productos. Al borrarla, quedarán <b>sin categoría</b>.`
          : "Se eliminará de forma permanente.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Sí, eliminar",
      cancelButtonText: "Cancelar",
    });

    if (!result.isConfirmed) return;

    try {
      setErr(null);
      await deleteCategory(cat.id);

      setCategories((prev) => prev.filter((c) => c.id !== cat.id));
      setCatProductCount((prev) => {
        const copy = { ...prev };
        delete copy[cat.id];
        return copy;
      });

      notify.success("Categoría eliminada ✅");
    } catch (e: any) {
      const msg = e?.message || "Error eliminando categoría";
      setErr(msg);
      notify.error(msg);
    }
  }

  async function persistCategoryOrder(next: Category[]) {
    const normalized = next.map((c, idx) => ({ ...c, sortOrder: idx + 1 }));

    setCategories((prev) =>
      prev.map((c) => {
        const found = normalized.find((x) => x.id === c.id);
        return found ? { ...c, sortOrder: found.sortOrder } : c;
      })
    );

    const changed = normalized.filter((c) => {
      const old = categories.find((x) => x.id === c.id);
      return (old?.sortOrder ?? 0) !== c.sortOrder;
    });

    if (changed.length === 0) return;

    try {
      await Promise.all(changed.map((c) => updateCategory(c.id, { sortOrder: c.sortOrder })));
      notify.success("Orden actualizado ✅");
      await refresh();
    } catch (e: any) {
      notify.error(e?.message || "No se pudo guardar el orden");
      await refresh();
    }
  }

  if (!user) return null;

  return (
    <PageShell>
      <PageHeader
        title="Categorías"
        subtitle="Creá, editá, activá/desactivá, reordená y eliminá categorías."
        user={user}
        onLogout={handleLogout}
      />

      <main className="space-y-6">
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/dashboard" className="inline-flex items-center gap-2 rounded-xl border border-slate-700/60 bg-slate-900/60 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:border-slate-500 hover:text-slate-100 transition-all">
            🏠 Volver al Dashboard
          </Link>

          <div className="flex items-center gap-2 flex-1 min-w-0">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar..."
              className="w-full sm:w-48 rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
            />

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
            >
              <option value="ALL">Todas</option>
              <option value="ACTIVE">Activas</option>
              <option value="INACTIVE">Inactivas</option>
            </select>
          </div>
        </div>

        {err && (
          <Card>
            <p className="text-sm text-red-400">{err}</p>
          </Card>
        )}

        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <div className="text-xs text-slate-400">Total</div>
            <div className="text-2xl font-semibold text-slate-100">{categories.length}</div>
          </Card>
          <Card>
            <div className="text-xs text-slate-400">Activas</div>
            <div className="text-2xl font-semibold text-slate-100">{activeCount}</div>
          </Card>
          <Card>
            <div className="text-xs text-slate-400">Inactivas</div>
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
            + Nueva categoría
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

        {view === "create" && (
          <Card>
          <div className="grid gap-3 md:grid-cols-12">
            <div className="md:col-span-6">
              <label className="block text-sm text-slate-300 mb-1">Nombre</label>
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Ej: Cafetería"
                className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
              />
            </div>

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
              <ImagePicker
                label="Imagen de categoría (opcional)"
                value={newImageUrl}
                onChange={setNewImageUrl}
                hint="Subí una imagen de la categoría."
              />
            </div>

            <div className="md:col-span-12 flex gap-2">
              <button
                onClick={onCreate}
                disabled={loading || !newName.trim()}
                className="rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-4 py-2 text-sm font-medium text-white"
              >
                {loading ? "Procesando..." : "Crear categoría"}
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
        </Card>
        )}

        {view === "list" && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-100">Activas ({activeList.length})</h2>
              <p className="text-xs text-slate-400">Arrastrá "≡" para reordenar.</p>
            </div>

            {activeList.length === 0 ? (
              <p className="mt-3 text-sm text-slate-400">No hay categorías activas.</p>
            ) : (
              <SortableList
                dragGroup="categories-active"
                items={activeList}
                getId={(c) => c.id}
                className="mt-3 space-y-2"
                onReorder={(next) => persistCategoryOrder(next)}
                renderItem={({ item: c, draggableProps, handleProps }) => (
                  <CategoryRow
                    key={c.id}
                    category={c}
                    editing={editingCatId === c.id}
                    onStartEdit={startCatEdit}
                    onCancelEdit={cancelCatEdit}
                    onToggle={onToggle}
                    onDelete={onDelete}
                    onOpenSections={openSectionsModal}
                    productCount={catProductCount[c.id] ?? 0}
                    draggableProps={draggableProps}
                    handleProps={handleProps}
                  />
                )}
              />
            )}
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-100">Inactivas ({inactiveList.length})</h2>
              <p className="text-xs text-slate-400">Arrastrá "≡" para reordenar.</p>
            </div>

            {inactiveList.length === 0 ? (
              <p className="mt-3 text-sm text-slate-400">No hay categorías inactivas.</p>
            ) : (
              <SortableList
                dragGroup="categories-inactive"
                items={inactiveList}
                getId={(c) => c.id}
                className="mt-3 space-y-2"
                onReorder={(next) => persistCategoryOrder(next)}
                renderItem={({ item: c, draggableProps, handleProps }) => (
                  <CategoryRow
                    key={c.id}
                    category={c}
                    editing={editingCatId === c.id}
                    onStartEdit={startCatEdit}
                    onCancelEdit={cancelCatEdit}
                    onToggle={onToggle}
                    onDelete={onDelete}
                    onOpenSections={openSectionsModal}
                    productCount={catProductCount[c.id] ?? 0}
                    draggableProps={draggableProps}
                    handleProps={handleProps}
                  />
                )}
              />
            )}
          </Card>
        </div>
        )}
      </main>

      {/* ── Edit slide panel ── */}
      {editingCatId !== null && (
        <>
          <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm" onClick={cancelCatEdit} />
          <div className="fixed inset-y-0 right-0 z-50 flex flex-col w-full sm:w-110 -slate-950 border-l border-slate-800 shadow-2xl">

            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">Editar Categoría</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {categories.find(c => c.id === editingCatId)?.name ?? `ID ${editingCatId}`}
                </p>
              </div>
              <button onClick={cancelCatEdit} className="text-slate-400 hover:text-white text-xl leading-none transition-colors">✕</button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">

              <div>
                <label className="block text-xs text-slate-400 mb-1">Nombre</label>
                <input
                  value={editCatName}
                  onChange={(e) => setEditCatName(e.target.value)}
                  className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Orden</label>
                <input type="number" min="1"
                  value={editCatSortOrder} onChange={(e) => setEditCatSortOrder(e.target.value)}
                  className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                />
              </div>

              <ImagePicker
                label="Imagen de categoría"
                value={editCatImageUrl}
                onChange={setEditCatImageUrl}
                hint="Subí una imagen de la categoría."
              />

            </div>

            {/* Footer */}
            <div className="px-5 py-4 border-t border-slate-800 flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500">ID <span className="font-mono text-slate-300">{editingCatId}</span></span>
              <div className="flex gap-2">
                <button onClick={cancelCatEdit}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm text-slate-200 hover:bg-slate-800">
                  Cancelar
                </button>
                <button onClick={saveCatEdit} disabled={loading}
                  className="rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-4 py-2 text-sm font-medium text-white">
                  {loading ? "Guardando..." : "Guardar"}
                </button>
              </div>
            </div>

          </div>
        </>
      )}

      {sectionsModalOpen && selectedCategory && (
        <ManageSectionsModal
          categoryId={selectedCategory.id}
          categoryName={selectedCategory.name}
          isOpen={sectionsModalOpen}
          onClose={closeSectionsModal}
        />
      )}
    </PageShell>
  );
}

function CategoryRow({
  category,
  editing,
  onStartEdit,
  onCancelEdit,
  onToggle,
  onDelete,
  onOpenSections,
  productCount,
  draggableProps,
  handleProps,
}: {
  category: Category;
  editing: boolean;
  onStartEdit: (c: Category) => void;
  onCancelEdit: () => void;
  onToggle: (c: Category) => void;
  onDelete: (c: Category) => void;
  onOpenSections: (c: Category) => void;
  productCount: number;
  draggableProps: React.HTMLAttributes<HTMLElement>;
  handleProps: React.HTMLAttributes<HTMLElement>;
}) {
  const imgSrc = category.imageUrl ? resolveMediaUrl(category.imageUrl) : null;

  const badge = category.isActive
    ? "border-emerald-800 bg-emerald-950/40 text-emerald-200"
    : "border-slate-700 bg-slate-900 text-slate-300";

  return (
    <div {...draggableProps} className={`rounded-2xl border transition-colors ${
      editing ? "border-indigo-500/40 bg-slate-900/80" : "border-slate-800 bg-slate-950/40"
    }`}>
      {/* Info row */}
      <div className="flex items-center gap-3 p-4">
        <span {...handleProps} className="text-slate-600 cursor-grab hover:text-slate-400 shrink-0 text-lg leading-none">≡</span>

        {imgSrc ? (
          <img
            src={imgSrc}
            alt={category.name}
            className="h-12 w-12 rounded-xl object-cover border border-slate-800 shrink-0"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="h-12 w-12 rounded-xl border border-slate-800 bg-slate-900/40 shrink-0" />
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-slate-100 truncate">{category.name}</span>
            <span className={`text-xs px-2 py-0.5 rounded-full border ${badge}`}>
              {category.isActive ? "Activa" : "Inactiva"}
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500 flex flex-wrap gap-3">
            <span>Orden: <span className="text-slate-400">{category.sortOrder ?? 1}</span></span>
            <span>ID: <span className="text-slate-400">{category.id}</span></span>
            {productCount > 0 && <span className="text-amber-400 font-medium">{productCount} productos</span>}
          </div>
        </div>
      </div>

      {/* Actions row */}
      <div className="flex flex-wrap items-center gap-2 px-4 pb-4 border-t border-slate-800/40 pt-3">
        <button
          onClick={() => editing ? onCancelEdit() : onStartEdit(category)}
          className={`h-9 px-4 rounded-xl border text-sm font-medium transition-all ${
            editing
              ? "border-indigo-700 bg-indigo-900/40 text-indigo-300 hover:bg-indigo-900/60"
              : "border-slate-700 bg-slate-900/60 text-slate-200 hover:bg-slate-800 hover:border-slate-600"
          }`}
        >
          {editing ? "✕ Cancelar" : "✏️ Editar"}
        </button>

        {!editing && (
          <button
            onClick={() => onOpenSections(category)}
            className="h-9 px-4 rounded-xl border border-blue-800/60 bg-blue-950/30 text-sm text-blue-300 hover:bg-blue-950/60 transition-all"
          >
            🗂️ Subcategorías
          </button>
        )}

        {!editing && (
          <button
            onClick={() => onToggle(category)}
            className={`h-9 px-4 rounded-xl border text-sm transition-all ${
              category.isActive
                ? "border-amber-800/60 bg-amber-950/30 text-amber-300 hover:bg-amber-950/60"
                : "border-emerald-800/60 bg-emerald-950/30 text-emerald-300 hover:bg-emerald-950/60"
            }`}
          >
            {category.isActive ? "⏸ Desactivar" : "▶ Activar"}
          </button>
        )}

        {!editing && (
          <button
            onClick={() => onDelete(category)}
            className="h-9 px-4 rounded-xl border border-red-800/60 bg-red-950/30 text-sm text-red-300 hover:bg-red-950/60 transition-all ml-auto"
          >
            🗑️ Eliminar
          </button>
        )}
      </div>
    </div>
  );
}