// lib/checkoutForm.ts
// Formulario de datos que el cliente completa antes de mandar el pedido.
// Vive en menuConfig.checkoutForm: { enabled, fields: [{ id, label, enabled, required }] }.
// Los campos fijos traducen su nombre; los propios ("custom_…") usan el texto
// que escribió el negocio.

export const PRESET_FIELDS = ["fullName", "phone", "province", "dni", "postalCode", "address"] as const;
export type PresetFieldId = (typeof PRESET_FIELDS)[number];

export type CheckoutField = {
  id: string;
  /** Solo en los campos propios. */
  label: string;
  /** Si se le pide al cliente. */
  enabled: boolean;
  required: boolean;
};

export type CheckoutFormConfig = { enabled: boolean; fields: CheckoutField[] };

export const MAX_CUSTOM_FIELDS = 5;

// Nombre y celular, obligatorios; el resto se pide pero es opcional.
const DEFAULT_REQUIRED: PresetFieldId[] = ["fullName", "phone"];

export function isPreset(id: string): id is PresetFieldId {
  return (PRESET_FIELDS as readonly string[]).includes(id);
}

/** Lee la config guardada y completa los campos fijos que falten. */
export function normalizeCheckoutForm(raw: any): CheckoutFormConfig {
  const saved: any[] = Array.isArray(raw?.fields) ? raw.fields : [];
  const byId = new Map(saved.filter((f) => f && typeof f.id === "string").map((f) => [f.id, f]));
  const presets: CheckoutField[] = PRESET_FIELDS.map((id) => {
    const f = byId.get(id);
    return {
      id,
      label: "",
      enabled: f ? f.enabled !== false : true,
      required: f ? f.required === true : DEFAULT_REQUIRED.includes(id),
    };
  });
  const customs: CheckoutField[] = saved
    .filter((f) => f && typeof f.id === "string" && f.id.startsWith("custom_") && String(f.label ?? "").trim())
    .slice(0, MAX_CUSTOM_FIELDS)
    .map((f) => ({ id: f.id, label: String(f.label).trim(), enabled: f.enabled !== false, required: f.required === true }));
  return { enabled: raw?.enabled === true, fields: [...presets, ...customs] };
}

/** Campos que ve el cliente (activos), en orden. */
export function activeFields(cfg: CheckoutFormConfig): CheckoutField[] {
  return cfg.enabled ? cfg.fields.filter((f) => f.enabled) : [];
}

export function fieldLabel(f: CheckoutField, t: (key: string) => string): string {
  return isPreset(f.id) ? t(`checkout.field_${f.id}`) : f.label;
}

/** Tipo de teclado en el celular para cada campo. */
export function fieldInputProps(id: string): { type: string; inputMode?: "numeric" | "tel" | "text"; autoComplete?: string } {
  switch (id) {
    case "fullName":   return { type: "text", autoComplete: "name" };
    case "phone":      return { type: "tel", inputMode: "tel", autoComplete: "tel" };
    case "dni":        return { type: "text", inputMode: "numeric" };
    case "postalCode": return { type: "text", autoComplete: "postal-code" };
    case "province":   return { type: "text", autoComplete: "address-level1" };
    case "address":    return { type: "text", autoComplete: "street-address" };
    default:           return { type: "text" };
  }
}

export function newCustomId(): string {
  return `custom_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}
