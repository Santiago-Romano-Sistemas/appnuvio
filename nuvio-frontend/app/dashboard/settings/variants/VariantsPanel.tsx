"use client";

import { useEffect, useState } from "react";
import { useTheme } from "@/context/ThemeContext";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  listVariantGroups, createVariantGroup, updateVariantGroup, deleteVariantGroup,
  addVariantOption, deleteVariantOption,
  type VariantGroupData,
} from "@/lib/api";
import { useTranslation } from "@/context/LanguageContext";

export default function VariantsPanel({ onChange }: { onChange?: () => void }) {
  const { theme } = useTheme();
  const isLight = theme === "light";
  const { t } = useTranslation();

  const card    = isLight ? "bg-white border-gray-200 shadow-sm" : "bg-slate-800/60 border-slate-700/50";
  const textSub = isLight ? "text-gray-500"                      : "text-slate-400";
  const divider = isLight ? "border-gray-100"                    : "border-slate-700/50";
  const inputCls = isLight
    ? "bg-white border-gray-300 text-gray-900 placeholder:text-gray-400"
    : "bg-slate-800 border-slate-600 text-slate-100 placeholder:text-slate-500";
  const btnBase = isLight ? "border-gray-200 bg-white hover:bg-gray-50 text-gray-700" : "border-slate-600 bg-slate-700 hover:bg-slate-600 text-slate-200";
  const toggleOn  = "bg-emerald-600 text-white border-emerald-600";
  const toggleOff = isLight ? "bg-gray-100 border-gray-200 text-gray-500" : "bg-slate-700 border-slate-600 text-slate-400";

  const [groups, setGroups] = useState<VariantGroupData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [groupModal, setGroupModal] = useState<{ mode: "create" | "edit"; group?: VariantGroupData } | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);

  const [saving, setSaving] = useState(false);
  const [newOptionName, setNewOptionName] = useState<Record<number, string>>({});

  async function load() {
    setLoading(true); setError(null);
    try {
      const grpRes = await listVariantGroups();
      setGroups(grpRes.variantGroups);
    } catch (e: any) { setError(e.message || t("variants.load_error")); }
    finally { setLoading(false); }
  }

  useEffect(() => { load(); }, []);

  async function handleSaveGroup(name: string, required: boolean, multiSelect: boolean) {
    setSaving(true);
    try {
      if (groupModal?.mode === "edit" && groupModal.group) {
        const res = await updateVariantGroup(groupModal.group.id, { name, required, multiSelect });
        setGroups((prev) => prev.map((g) => g.id === res.variantGroup.id ? { ...res.variantGroup, options: g.options, productLinks: g.productLinks } : g));
      } else {
        const res = await createVariantGroup({ name, required, multiSelect });
        setGroups((prev) => [...prev, res.variantGroup]);
      }
      setGroupModal(null);
      onChange?.();
    } catch { } finally { setSaving(false); }
  }

  async function handleToggleActive(g: VariantGroupData) {
    try {
      const res = await updateVariantGroup(g.id, { isActive: !g.isActive });
      setGroups((prev) => prev.map((x) => x.id === g.id ? { ...res.variantGroup, options: x.options, productLinks: x.productLinks } : x));
      onChange?.();
    } catch { }
  }

  async function handleDeleteGroup(id: number) {
    setSaving(true);
    try {
      await deleteVariantGroup(id);
      setGroups((prev) => prev.filter((g) => g.id !== id));
      setDeleteConfirm(null);
      onChange?.();
    } catch { } finally { setSaving(false); }
  }

  async function handleAddOption(groupId: number) {
    const name = (newOptionName[groupId] ?? "").trim();
    if (!name) return;
    setSaving(true);
    try {
      const res = await addVariantOption(groupId, { name, sortOrder: groups.find(g => g.id === groupId)?.options.length ?? 0 });
      setGroups((prev) => prev.map((g) => g.id === groupId ? { ...g, options: [...g.options, res.option] } : g));
      setNewOptionName((prev) => ({ ...prev, [groupId]: "" }));
      onChange?.();
    } catch { } finally { setSaving(false); }
  }

  async function handleDeleteOption(groupId: number, optId: number) {
    try {
      await deleteVariantOption(groupId, optId);
      setGroups((prev) => prev.map((g) => g.id === groupId ? { ...g, options: g.options.filter((o) => o.id !== optId) } : g));
      onChange?.();
    } catch { }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-xl font-bold">{t("variants.title")}</h2>
          <p className={`text-sm mt-0.5 ${textSub}`}>
            {t("variants.subtitle")}
          </p>
        </div>
        <button
          onClick={() => setGroupModal({ mode: "create" })}
          className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors"
        >
          {t("variants.new_group_btn")}
        </button>
      </div>

      {loading ? (
        <div className={`py-20 text-center text-sm ${textSub}`}>{t("common.loading")}</div>
      ) : error ? (
        <div className="py-10 text-center text-red-400 text-sm">{error}</div>
      ) : groups.length === 0 ? (
        <div className={`py-20 text-center ${textSub}`}>
          <div className="text-4xl mb-3">🔧</div>
          <p className="text-sm font-medium">{t("variants.empty_title")}</p>
          <p className="text-xs mt-1 opacity-60">{t("variants.empty_hint")}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((g) => (
            <div key={g.id} className={`rounded-2xl border overflow-hidden ${card} ${!g.isActive ? "opacity-50" : ""}`}>
              <div className={`flex items-start sm:items-center gap-3 px-4 sm:px-5 py-3 sm:py-4 border-b flex-wrap ${divider}`}>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm">{g.name}</p>
                  <p className={`text-xs mt-0.5 ${textSub}`}>
                    {g.required ? t("variants.required") : t("variants.optional")} · {g.multiSelect ? t("variants.multi_select") : t("variants.single_select")}
                    {g.productLinks.length > 0 && ` · ${g.productLinks.length} ${g.productLinks.length === 1 ? t("variants.product_singular") : t("variants.product_plural")}`}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end w-full sm:w-auto">
                  <button
                    onClick={() => handleToggleActive(g)}
                    className={`h-7 px-2.5 rounded-lg border text-xs font-semibold transition-colors ${g.isActive ? toggleOn : toggleOff}`}
                  >
                    {g.isActive ? t("common.active") : t("common.inactive")}
                  </button>
                  <button
                    onClick={() => setGroupModal({ mode: "edit", group: g })}
                    className={`h-7 px-2.5 rounded-lg border text-xs font-medium transition-colors ${btnBase}`}
                  >
                    {t("promotions.edit")}
                  </button>
                  <button onClick={() => setDeleteConfirm(g.id)} className={`h-7 px-2.5 rounded-lg border text-xs ${btnBase} opacity-60 hover:opacity-100`}>
                    {t("promotions.delete")}
                  </button>
                </div>
              </div>

              <div className="px-4 sm:px-5 py-3 space-y-2">
                {g.options.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-2">
                    {g.options.map((opt) => (
                      <div key={opt.id} className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${btnBase}`}>
                        <span>{opt.name}</span>
                        <button
                          onClick={() => handleDeleteOption(g.id, opt.id)}
                          className="opacity-50 hover:opacity-100 transition-opacity leading-none"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex gap-2">
                  <input
                    value={newOptionName[g.id] ?? ""}
                    onChange={(e) => setNewOptionName((prev) => ({ ...prev, [g.id]: e.target.value }))}
                    onKeyDown={(e) => e.key === "Enter" && handleAddOption(g.id)}
                    placeholder={t("variants.new_option_placeholder")}
                    className={`flex-1 h-8 px-3 rounded-lg border text-xs outline-none focus:ring-2 focus:ring-emerald-500/50 ${inputCls}`}
                  />
                  <button
                    onClick={() => handleAddOption(g.id)}
                    disabled={!(newOptionName[g.id] ?? "").trim()}
                    className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold transition-colors"
                  >
                    {t("variants.add_option")}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {groupModal && (
        <GroupFormModal
          mode={groupModal.mode}
          initial={groupModal.group}
          onClose={() => setGroupModal(null)}
          onSave={handleSaveGroup}
          saving={saving}
          theme={theme}
        />
      )}

      <ConfirmDialog
        open={deleteConfirm !== null}
        title={t("variants.delete_confirm_title", { name: groups.find((g) => g.id === deleteConfirm)?.name ?? "" })}
        message={t("variants.delete_confirm_msg")}
        confirmText={t("promotions.delete")}
        danger
        onConfirm={() => deleteConfirm !== null && handleDeleteGroup(deleteConfirm)}
        onClose={() => setDeleteConfirm(null)}
      />
    </div>
  );
}

function GroupFormModal({
  mode, initial, onClose, onSave, saving, theme,
}: {
  mode: "create" | "edit";
  initial?: VariantGroupData;
  onClose: () => void;
  onSave: (name: string, required: boolean, multiSelect: boolean) => void;
  saving: boolean;
  theme: string;
}) {
  const { t } = useTranslation();
  const isLight = theme === "light";
  const cardBg = isLight ? "bg-white text-gray-900" : "bg-slate-900 text-slate-100";
  const inputCls = isLight ? "bg-white border-gray-300 text-gray-900" : "bg-slate-800 border-slate-600 text-slate-100";
  const divider = isLight ? "border-gray-100" : "border-slate-700";
  const btnBase = isLight ? "border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-700" : "border-slate-600 bg-slate-700 hover:bg-slate-600 text-slate-200";

  const [name, setName] = useState(initial?.name ?? "");
  const [required, setRequired] = useState(initial?.required ?? true);
  const [multiSelect, setMultiSelect] = useState(initial?.multiSelect ?? false);

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 confirm-dialog-overlay" onClick={onClose}>
      <div className={`w-full max-w-sm rounded-2xl ${cardBg} shadow-2xl overflow-hidden confirm-dialog-panel`} onClick={(e) => e.stopPropagation()}>
        <div className={`flex items-center justify-between px-5 py-4 border-b ${divider}`}>
          <p className="font-bold">{mode === "create" ? t("variants.new_group_modal_title") : t("variants.edit_group_modal_title")}</p>
          <button onClick={onClose} className="opacity-50 hover:opacity-100">✕</button>
        </div>
        <div className="px-5 py-4 space-y-4">
          <div>
            <label className="text-xs font-semibold mb-1.5 block opacity-60">{t("variants.group_name_label")}</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("variants.group_name_placeholder")}
              className={`w-full h-10 px-3 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-emerald-500/50 ${inputCls}`}
            />
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => setRequired((v) => !v)}
              className={`flex-1 h-9 rounded-xl border text-xs font-semibold transition-colors ${required ? "bg-emerald-600 border-emerald-600 text-white" : btnBase}`}
            >
              {required ? t("variants.required_toggle_on") : t("variants.optional")}
            </button>
            <button
              onClick={() => setMultiSelect((v) => !v)}
              className={`flex-1 h-9 rounded-xl border text-xs font-semibold transition-colors ${multiSelect ? "bg-indigo-600 border-indigo-600 text-white" : btnBase}`}
            >
              {multiSelect ? t("variants.multi_toggle_on") : t("variants.single_option")}
            </button>
          </div>
        </div>
        <div className={`px-5 py-4 border-t ${divider} flex justify-end gap-3`}>
          <button onClick={onClose} className={`h-9 px-4 rounded-xl border text-sm ${btnBase}`}>{t("common.cancel")}</button>
          <button
            onClick={() => onSave(name.trim(), required, multiSelect)}
            disabled={!name.trim() || saving}
            className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-sm font-semibold transition-colors"
          >
            {saving ? t("common.saving") : t("common.save")}
          </button>
        </div>
      </div>
    </div>
  );
}
