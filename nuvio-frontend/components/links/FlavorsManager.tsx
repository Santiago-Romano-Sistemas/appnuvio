"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/Card";
import { notify } from "@/lib/notify";
import {
  listFlavors,
  createFlavor,
  updateFlavor,
  deleteFlavor,
  type Flavor,
} from "@/lib/api";
import { useTranslation } from "@/context/LanguageContext";
import { confirmAction } from "@/lib/confirm";

/**
 * CRUD de sabores. Pensado para vivir embebido dentro de la página de Categorías.
 * No incluye PageShell — solo la card y la lógica.
 */
export function FlavorsManager() {
  const { t } = useTranslation();
  const [flavors, setFlavors] = useState<Flavor[]>([]);
  const [loading, setLoading] = useState(true);

  // Form de alta
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [creating, setCreating] = useState(false);

  // Edición inline
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editCategory, setEditCategory] = useState("");

  useEffect(() => { refresh(); }, []);

  async function refresh() {
    try {
      setLoading(true);
      const { flavors } = await listFlavors();
      setFlavors(flavors);
    } catch (e: any) {
      notify.error(e?.message || t("flavors_manager.load_error"));
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate() {
    if (!newName.trim()) { notify.error(t("flavors_manager.name_required")); return; }
    setCreating(true);
    try {
      const cat = newCategory.trim();
      await createFlavor({ name: newName.trim(), category: cat || null });
      setNewName("");
      // Mantenemos newCategory para crear varios del mismo grupo seguidos
      notify.success(t("flavors_manager.created_success"));
      await refresh();
    } catch (e: any) {
      notify.error(e?.message || t("flavors_manager.create_error"));
    } finally {
      setCreating(false);
    }
  }

  function startEdit(f: Flavor) {
    setEditingId(f.id);
    setEditName(f.name);
    setEditCategory(f.category ?? "");
  }

  async function handleSaveEdit() {
    if (editingId == null) return;
    if (!editName.trim()) { notify.error(t("flavors_manager.name_required")); return; }
    try {
      const cat = editCategory.trim();
      await updateFlavor(editingId, { name: editName.trim(), category: cat || null });
      setEditingId(null);
      notify.success(t("flavors_manager.saved"));
      await refresh();
    } catch (e: any) {
      notify.error(e?.message || t("flavors_manager.save_error"));
    }
  }

  async function handleToggleActive(f: Flavor) {
    try {
      await updateFlavor(f.id, { isActive: !f.isActive });
      await refresh();
    } catch (e: any) {
      notify.error(e?.message || t("flavors_manager.status_error"));
    }
  }

  async function handleDelete(f: Flavor) {
    if (!(await confirmAction({ title: t("flavors_manager.delete_confirm", { name: f.name }) }))) return;
    try {
      await deleteFlavor(f.id);
      notify.success(t("flavors_manager.deleted"));
      await refresh();
    } catch (e: any) {
      notify.error(e?.message || t("flavors_manager.delete_error"));
    }
  }

  // Agrupar por categoría
  const grouped = flavors.reduce<Record<string, Flavor[]>>((acc, f) => {
    const k = f.category ?? t("products.no_category");
    (acc[k] ??= []).push(f);
    return acc;
  }, {});
  const groupKeys = Object.keys(grouped).sort();
  const suggestions = Array.from(new Set(flavors.map((f) => f.category).filter(Boolean))) as string[];

  return (
    <div className="space-y-5">
      <Card>
        <div className="flex items-center gap-2.5 mb-4">
          <div className="w-9 h-9 rounded-xl bg-slate-800 border border-slate-700/60 flex items-center justify-center text-base">🍦</div>
          <div>
            <h2 className="text-sm font-semibold text-slate-100">{t("flavors_manager.add_title")}</h2>
            <p className="text-xs text-slate-500">{t("flavors_manager.add_hint")}</p>
          </div>
        </div>

        <div className="grid sm:grid-cols-[1fr_1fr_auto] gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={t("flavors_manager.name_placeholder")}
            maxLength={80}
            className="rounded-xl bg-slate-800 border border-slate-700 px-3 py-2.5 text-sm text-white outline-none focus:border-indigo-500"
          />
          <input
            type="text"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            placeholder={t("flavors_manager.category_placeholder")}
            list="flavor-categories-inline"
            maxLength={40}
            className="rounded-xl bg-slate-800 border border-slate-700 px-3 py-2.5 text-sm text-white outline-none focus:border-indigo-500"
          />
          <button
            onClick={handleCreate}
            disabled={creating || !newName.trim()}
            className="rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-5 py-2.5 text-sm font-semibold text-white transition"
          >
            {creating ? t("flavors_manager.creating") : t("flavors_manager.add_btn")}
          </button>
        </div>

        {suggestions.length > 0 && (
          <datalist id="flavor-categories-inline">
            {suggestions.map((s) => <option key={s} value={s} />)}
          </datalist>
        )}
      </Card>

      <Card>
        <h2 className="text-sm font-semibold text-slate-100 mb-4">{t("flavors_manager.list_title", { count: flavors.length })}</h2>

        {loading ? (
          <div className="space-y-2 animate-pulse">
            <div className="h-10 rounded bg-slate-800" />
            <div className="h-10 rounded bg-slate-800/60" />
          </div>
        ) : flavors.length === 0 ? (
          <p className="text-sm text-slate-400 py-6 text-center">{t("flavors_manager.empty")}</p>
        ) : (
          <div className="space-y-5">
            {groupKeys.map((g) => (
              <div key={g}>
                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">{g}</h3>
                <ul className="space-y-1.5">
                  {grouped[g].map((f) => {
                    const isEditing = editingId === f.id;
                    return (
                      <li
                        key={f.id}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 ${
                          f.isActive
                            ? "border-slate-700 bg-slate-800/60"
                            : "border-slate-800 bg-slate-900/40 opacity-60"
                        }`}
                      >
                        {isEditing ? (
                          <>
                            <input value={editName} onChange={(e) => setEditName(e.target.value)} className="flex-1 rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-sm text-white outline-none focus:border-indigo-500" />
                            <input value={editCategory} onChange={(e) => setEditCategory(e.target.value)} placeholder={t("flavors_manager.category_placeholder_edit")} className="w-32 rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-sm text-white outline-none focus:border-indigo-500" />
                            <button onClick={handleSaveEdit} className="rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white">{t("common.save")}</button>
                            <button onClick={() => setEditingId(null)} className="rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs text-slate-300">{t("common.cancel")}</button>
                          </>
                        ) : (
                          <>
                            <span className="flex-1 text-sm text-slate-100">{f.name}</span>
                            <button onClick={() => handleToggleActive(f)} className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${f.isActive ? "border-emerald-700/60 bg-emerald-950/30 text-emerald-300 hover:bg-emerald-950/60" : "border-slate-700 bg-slate-800 text-slate-400 hover:bg-slate-700"}`}>{f.isActive ? t("common.active") : t("common.inactive")}</button>
                            <button onClick={() => startEdit(f)} className="rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-xs text-slate-300">{t("flavors_manager.edit")}</button>
                            <button onClick={() => handleDelete(f)} className="rounded-lg border border-red-900/50 bg-red-950/20 hover:bg-red-950/50 px-2.5 py-1 text-xs text-red-400">✕</button>
                          </>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card>
        <p className="text-xs text-slate-400">
          {t("flavors_manager.footer_hint")}
        </p>
      </Card>
    </div>
  );
}
