"use client";

import { Card } from "@/components/ui/Card";
import { useTranslation } from "@/context/LanguageContext";
import {
  type CheckoutFormConfig,
  type CheckoutField,
  MAX_CUSTOM_FIELDS,
  fieldLabel,
  isPreset,
  newCustomId,
} from "@/lib/checkoutForm";

// Ajustes del formulario de datos que el cliente completa al pedir.
export default function CheckoutFormCard({
  value,
  onChange,
}: {
  value: CheckoutFormConfig;
  onChange: (next: CheckoutFormConfig) => void;
}) {
  const { t } = useTranslation();
  const customs = value.fields.filter((f) => !isPreset(f.id));

  function patch(id: string, campos: Partial<CheckoutField>) {
    onChange({ ...value, fields: value.fields.map((f) => (f.id === id ? { ...f, ...campos } : f)) });
  }
  function addCustom() {
    if (customs.length >= MAX_CUSTOM_FIELDS) return;
    onChange({ ...value, fields: [...value.fields, { id: newCustomId(), label: "", enabled: true, required: false }] });
  }
  function removeCustom(id: string) {
    onChange({ ...value, fields: value.fields.filter((f) => f.id !== id) });
  }

  const check = "w-4 h-4 rounded border-slate-600 bg-slate-900 text-indigo-600 focus:ring-indigo-500";

  return (
    <Card>
      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          checked={value.enabled}
          onChange={(e) => onChange({ ...value, enabled: e.target.checked })}
          className={`${check} mt-0.5`}
        />
        <div>
          <h2 className="text-sm font-semibold text-slate-100">📝 {t("checkout.settings_title")}</h2>
          <p className="text-xs text-slate-400 mt-0.5">{t("checkout.settings_hint")}</p>
        </div>
      </label>

      {value.enabled && (
        <div className="mt-4 space-y-2 animate-fade-in">
          <div className="hidden sm:grid grid-cols-[1fr_auto_auto] gap-4 px-4 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <span>{t("checkout.col_field")}</span>
            <span className="w-16 text-center">{t("checkout.col_ask")}</span>
            <span className="w-20 text-center">{t("checkout.col_required")}</span>
          </div>

          {value.fields.map((f) => {
            const custom = !isPreset(f.id);
            return (
              <div
                key={f.id}
                className={`flex flex-wrap sm:grid sm:grid-cols-[1fr_auto_auto] items-center gap-x-4 gap-y-2 rounded-xl border px-4 py-3 transition-all ${
                  f.enabled ? "bg-indigo-950/30 border-indigo-500/40" : "bg-slate-800/40 border-slate-700"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0 w-full sm:w-auto">
                  {custom ? (
                    <>
                      <input
                        value={f.label}
                        onChange={(e) => patch(f.id, { label: e.target.value.slice(0, 60) })}
                        placeholder={t("checkout.custom_placeholder")}
                        className="flex-1 min-w-0 rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:ring-2 focus:ring-indigo-500/50"
                      />
                      <button
                        type="button"
                        onClick={() => removeCustom(f.id)}
                        aria-label={t("checkout.remove_field")}
                        title={t("checkout.remove_field")}
                        className="h-9 w-9 shrink-0 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </>
                  ) : (
                    <span className="text-sm font-medium text-slate-200">{fieldLabel(f, t)}</span>
                  )}
                </div>

                <label className="flex items-center gap-2 sm:justify-center sm:w-16 cursor-pointer text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={f.enabled}
                    onChange={(e) => patch(f.id, { enabled: e.target.checked, required: e.target.checked ? f.required : false })}
                    className={check}
                  />
                  <span className="sm:hidden">{t("checkout.col_ask")}</span>
                </label>

                <label className={`flex items-center gap-2 sm:justify-center sm:w-20 text-xs text-slate-300 ${f.enabled ? "cursor-pointer" : "opacity-40"}`}>
                  <input
                    type="checkbox"
                    checked={f.required}
                    disabled={!f.enabled}
                    onChange={(e) => patch(f.id, { required: e.target.checked })}
                    className={check}
                  />
                  <span className="sm:hidden">{t("checkout.col_required")}</span>
                </label>
              </div>
            );
          })}

          {customs.length < MAX_CUSTOM_FIELDS ? (
            <button
              type="button"
              onClick={addCustom}
              className="w-full rounded-xl border border-dashed border-slate-600 hover:border-indigo-500 hover:bg-indigo-950/20 px-4 py-3 text-sm font-medium text-slate-300 transition-colors"
            >
              + {t("checkout.add_field")}
            </button>
          ) : (
            <p className="text-xs text-slate-500">{t("checkout.max_fields", { n: MAX_CUSTOM_FIELDS })}</p>
          )}
          <p className="text-xs text-slate-500">{t("checkout.settings_footer")}</p>
        </div>
      )}
    </Card>
  );
}
