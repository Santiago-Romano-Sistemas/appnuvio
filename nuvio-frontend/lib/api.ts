// nuvio-frontend/lib/api.ts
import { getToken } from "@/lib/auth";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3001";

async function readErrorText(res: Response) {
  // intenta JSON con message/error; si no, texto plano
  const ct = res.headers.get("content-type") || "";
  try {
    if (ct.includes("application/json")) {
      const j = await res.json().catch(() => null);
      const msg = j?.message || j?.error || j?.details || JSON.stringify(j);
      return msg ? String(msg) : "";
    }
  } catch {}
  return await res.text().catch(() => "");
}

const FETCH_TIMEOUT_MS = 30_000; // 30 s — evita que el fetch cuelgue si el backend no responde

async function apiFetch<T>(path: string, options: RequestInit = {}) {
  const token = getToken();

  const headers = new Headers(options.headers);

  // JSON headers salvo FormData
  if (!(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  if (token) headers.set("Authorization", `Bearer ${token}`);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      credentials: "include",
      signal: controller.signal,
    });
  } catch (err: any) {
    if (err?.name === "AbortError") {
      throw new Error("La solicitud tardó demasiado. Verificá tu conexión o intentá más tarde.");
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }

  if (!res.ok) {
    if (res.status === 401) {
      if (typeof window !== "undefined") {
        localStorage.removeItem("nuvio_token");
        localStorage.removeItem("nuvio_user");
        localStorage.removeItem("nuvio_business_slug");
        localStorage.removeItem("nuvio_business_id");
        localStorage.removeItem("nuvio_business_name");
        localStorage.removeItem("nuvio_business_logo");
        window.location.href = "/login";
      }
      throw new Error("Sesión expirada");
    }
    const errText = await readErrorText(res);
    throw new Error(`HTTP ${res.status}${errText ? ` - ${errText}` : ""}`);
  }

  // ✅ 204 No Content
  if (res.status === 204) return undefined as T;

  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) return (await res.json()) as T;

  const text = await res.text().catch(() => "");
  return text as unknown as T;
}

/* =========================
  AUTH
========================= */

export async function loginRequest(email: string, password: string, recaptchaToken?: string) {
  const res = await fetch(`${API_BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, recaptchaToken }),
    credentials: "include",
  });

  if (!res.ok) {
    const text = await readErrorText(res);
    throw new Error(`Login falló: HTTP ${res.status}${text ? ` - ${text}` : ""}`);
  }

  const data = (await res.json()) as {
    token: string;
    user: { id: number; name: string; email: string; role: string; status?: string; plan?: PlanType | null; planExpiresAt?: string | null; paymentAlertEnabled?: boolean; paymentDueDate?: string | null };
  };

  if (typeof window !== "undefined") {
    localStorage.setItem("nuvio_token", data.token);
    localStorage.setItem("nuvio_user", JSON.stringify(data.user));
  }

  return data;
}

export async function googleAuthRequest(token: string, type: "credential" | "accessToken" = "credential") {
  const res = await fetch(`${API_BASE}/api/auth/google`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(type === "accessToken" ? { accessToken: token } : { credential: token }),
    credentials: "include",
  });

  if (!res.ok) {
    const text = await readErrorText(res);
    throw new Error(text || "Error al autenticar con Google");
  }

  const data = (await res.json()) as {
    token: string;
    user: { id: number; name: string; email: string; role: string; status: string };
    isNewUser: boolean;
  };

  if (typeof window !== "undefined") {
    localStorage.setItem("nuvio_token", data.token);
    localStorage.setItem("nuvio_user", JSON.stringify(data.user));
  }

  return data;
}

/** Paso 1: pide el cambio. Manda un código de 6 dígitos al email nuevo. */
export async function requestEmailChange(newEmail: string, currentPassword?: string) {
  return apiFetch<{ message: string; pendingEmail: string }>("/api/auth/change-email/request", {
    method: "POST",
    body: JSON.stringify({ newEmail, currentPassword }),
  });
}

/** Paso 2: confirma con el código. Recién acá cambia el email de la cuenta. */
export async function confirmEmailChange(code: string) {
  return apiFetch<{ message: string; user: { id: number; name: string; email: string; role: string } }>(
    "/api/auth/change-email/confirm",
    { method: "POST", body: JSON.stringify({ code }) }
  );
}

export async function changePassword(
  currentPassword: string,
  newPassword: string,
  confirmPassword: string
) {
  return apiFetch<{ message: string }>("/api/auth/change-password", {
    method: "PATCH",
    body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
  });
}

/* =========================
  BUSINESS / MENU
========================= */

import type { BusinessType } from "@/lib/businessType";

export async function getMyBusiness() {
  return apiFetch<{
    id: number;
    name: string;
    slug: string;
    address: string | null;
    whatsapp?: string | null;
    isActive?: boolean;
    businessType?: BusinessType;
    menuConfig?: Record<string, any>;
    logo?: string | null;
  }>("/api/business/me");
}

export async function getMenuBySlug(slug: string) {
  return apiFetch<{
    business: {
      id: number;
      name: string;
      address: string | null;
      whatsapp?: string | null;
      slug?: string | null;
      businessType?: BusinessType;
    };
    categories: { id: number; name: string; products: any[]; imageUrl?: string | null; sortOrder?: number | null }[];
    ungroupedProducts: any[];
  }>(`/api/menu/${encodeURIComponent(slug)}`);
}

export async function updateMyBusiness(input: {
  name?: string;
  slug?: string;
  whatsapp?: string | null;
  address?: string | null;
  isActive?: boolean;
  businessType?: BusinessType;
  cbu?: string | null;
  alias?: string | null;
  [key: string]: any;
}) {
  const updated = await apiFetch<{
    id: number;
    name: string;
    slug: string;
    address: string | null;
    whatsapp: string | null;
    isActive: boolean;
  }>("/api/business/me", {
    method: "PATCH",
    body: JSON.stringify(input),
  });

  if (typeof window !== "undefined") {
    localStorage.setItem("nuvio_business_id", String(updated.id));
    localStorage.setItem("nuvio_business_slug", updated.slug);
    localStorage.setItem("nuvio_business_name", updated.name);
  }

  return updated;
}

/** ===== BusinessCtx cache ===== */
export type BusinessCtx = { id: number; slug: string; name: string };

function getStoredUser(): { role?: string } | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem("nuvio_user");
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function ensureBusinessCtx(): Promise<BusinessCtx> {
  if (typeof window === "undefined") {
    throw new Error("ensureBusinessCtx() solo se puede usar en el cliente.");
  }

  const u = getStoredUser();
  if (u?.role === "SUPERADMIN") {
    throw new Error("SUPERADMIN no administra categorías/productos. Entrá al /admin.");
  }

  const idRaw = localStorage.getItem("nuvio_business_id");
  const slug = localStorage.getItem("nuvio_business_slug");
  const name = localStorage.getItem("nuvio_business_name");

  if (idRaw && slug) return { id: Number(idRaw), slug, name: name ?? "Mi negocio" };

  const b = await getMyBusiness();

  localStorage.setItem("nuvio_business_id", String(b.id));
  localStorage.setItem("nuvio_business_slug", b.slug);
  localStorage.setItem("nuvio_business_name", b.name);

  return { id: b.id, slug: b.slug, name: b.name };
}

/* =========================
  ADMIN
========================= */

export type PlanType = "BASICO" | "PROFESIONAL" | "PREMIUM";

export type AdminBusiness = {
  id: number;
  name: string;
  slug: string;
  plan: PlanType;
  planExpiresAt: string | null;
  isActive: boolean;
  subscriptionStatus?: string | null;
  setupFeePaid?: boolean | null;
  /** Servicio de actualización semanal de productos (sólo lunes). */
  weeklyUpdates?: boolean;
  paymentAlertEnabled?: boolean;
  paymentDueDate?: string | null;
  businessType?: BusinessType;
};

export type AdminLinkPage = {
  id: number;
  slug: string;
  title: string;
  plan: "FREE" | "PRO" | "BUSINESS";
  planExpiresAt: string | null;
  isActive: boolean;
  subscriptionStatus: "PENDING" | "ACTIVE" | "PAUSED" | "CANCELLED";
};

export type AdminUser = {
  id: number;
  name: string;
  email: string;
  role: "SUPERADMIN" | "CLIENT_OWNER";
  status: "ACTIVE" | "INACTIVE";
  createdAt?: string;
  businesses?: AdminBusiness[];
  linkPages?: AdminLinkPage[];
};

export const PLAN_LIMITS: Record<PlanType, {
  maxProducts: number | null;
  hasImages: boolean;
  hasFeatured: boolean;
  hasBulkEditor: boolean;
  // IA y panel de estadísticas son exclusivos de Premium. El backend los valida
  // igual (backend/lib/plans.js → PLAN_MINIMO): esto es solo para la UI.
  hasAiAssistant: boolean;
  hasAnalytics: boolean;
  label: string;
}> = {
  BASICO:      { maxProducts: 100,  hasImages: false, hasFeatured: false, hasBulkEditor: false, hasAiAssistant: false, hasAnalytics: false, label: "Básico" },
  PROFESIONAL: { maxProducts: 300,  hasImages: true,  hasFeatured: true,  hasBulkEditor: true,  hasAiAssistant: false, hasAnalytics: false, label: "Profesional" },
  PREMIUM:     { maxProducts: 1000, hasImages: true,  hasFeatured: true,  hasBulkEditor: true,  hasAiAssistant: true,  hasAnalytics: true,  label: "Premium" },
};

export async function adminListUsers(): Promise<AdminUser[]> {
  const data = await apiFetch<{ users: AdminUser[] }>("/api/admin/users");
  return data.users ?? [];
}

export async function adminCreateUser(input: {
  name: string;
  email: string;
  password: string;
  role?: "SUPERADMIN" | "CLIENT_OWNER";
}): Promise<AdminUser> {
  const data = await apiFetch<{ user: AdminUser }>("/api/admin/users", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return data.user;
}

export async function adminCreateDemoUser(input: {
  name: string;
  email: string;
  password: string;
}): Promise<AdminUser> {
  const data = await apiFetch<{ user: AdminUser }>("/api/admin/users/demo", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return data.user;
}

export async function adminSetUserStatus(
  userId: number,
  status: "ACTIVE" | "INACTIVE"
): Promise<AdminUser> {
  const data = await apiFetch<{ user: AdminUser }>(`/api/admin/users/${userId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
  return data.user;
}

export async function adminSetUserPlan(
  userId: number,
  plan: PlanType,
  planExpiresAt: string | null
): Promise<AdminBusiness> {
  const data = await apiFetch<{ business: AdminBusiness }>(`/api/admin/users/${userId}/plan`, {
    method: "PATCH",
    body: JSON.stringify({ plan, planExpiresAt }),
  });
  return data.business;
}

export async function adminSetUserLinksPlan(
  userId: number,
  plan: "FREE" | "PRO" | "BUSINESS",
  planExpiresAt: string | null
): Promise<AdminLinkPage> {
  const data = await apiFetch<{ linkPage: AdminLinkPage }>(`/api/admin/users/${userId}/links-plan`, {
    method: "PATCH",
    body: JSON.stringify({ plan, planExpiresAt }),
  });
  return data.linkPage;
}

export async function adminSetUserBusinessType(
  userId: number,
  businessType: BusinessType
): Promise<{ id: number; slug: string; businessType: BusinessType }> {
  const data = await apiFetch<{ business: { id: number; slug: string; businessType: BusinessType } }>(
    `/api/admin/users/${userId}/business-type`,
    { method: "PATCH", body: JSON.stringify({ businessType }) },
  );
  return data.business;
}

export async function adminSetPaymentAlert(
  userId: number,
  enabled: boolean,
  paymentDueDate: string | null
): Promise<void> {
  await apiFetch(`/api/admin/users/${userId}/payment-alert`, {
    method: "PATCH",
    body: JSON.stringify({ enabled, paymentDueDate }),
  });
}

export async function adminSetUserPassword(
  userId: number,
  password: string
): Promise<void> {
  await apiFetch(`/api/admin/users/${userId}/password`, {
    method: "PATCH",
    body: JSON.stringify({ password }),
  });
}

export async function adminDeleteUser(userId: number): Promise<{ message: string }> {
  return apiFetch(`/api/admin/users/${userId}`, { method: "DELETE" });
}

export async function adminSetBusinessActive(
  userId: number,
  isActive: boolean
): Promise<void> {
  await apiFetch(`/api/admin/users/${userId}/business-active`, {
    method: "PATCH",
    body: JSON.stringify({ isActive }),
  });
}

export async function adminSetWeeklyUpdates(userId: number, enabled: boolean): Promise<void> {
  await apiFetch(`/api/admin/users/${userId}/weekly-updates`, {
    method: "PATCH",
    body: JSON.stringify({ enabled }),
  });
}

export async function adminMarkSetupFeePaid(userId: number): Promise<void> {
  await apiFetch(`/api/admin/users/${userId}/setup-fee-paid`, { method: "PATCH" });
}

export async function adminUpdateUserEmail(userId: number, email: string): Promise<void> {
  await apiFetch(`/api/admin/users/${userId}/email`, {
    method: "PATCH",
    body: JSON.stringify({ email }),
  });
}

/* =========================
  CATEGORIES / PRODUCTS
========================= */

export type SuperCategory = {
  id: number;
  name: string;
  sortOrder: number;
  isActive: boolean;
  categories?: Category[];
};

export type Category = {
  id: number;
  name: string;
  imageUrl: string | null;
  isActive: boolean;
  sortOrder: number;
  superCategoryId?: number | null;
};

// ✅ price puede venir number o string desde Prisma/JSON
export type SaleUnit = "UNIT" | "KG" | "G100" | "DOCENA";

export type Product = {
  id: number;
  name: string;
  price: number | string | null;
  cost?: number | string | null;
  // null = ilimitado; viene como string decimal ("12.50").
  stock?: number | string | null;
  status: "ACTIVE" | "INACTIVE";
  categoryId: number | null;
  description?: string | null;
  imageUrl?: string | null;
  images?: string[];
  sortOrder?: number | null;
  deliveryModes?: string[];
  isOnSale?: boolean;
  labels?: string[];
  saleUnit?: SaleUnit;
  allowFlavorSelection?: boolean;
  maxFlavors?: number;
  flavorCategories?: string[];
};

export type Flavor = {
  id: number;
  name: string;
  category: string | null;
  sortOrder: number;
  isActive: boolean;
};

export async function listFlavors(): Promise<{ flavors: Flavor[] }> {
  return apiFetch("/api/flavors");
}

export async function createFlavor(input: { name: string; category?: string | null; isActive?: boolean }): Promise<{ flavor: Flavor }> {
  return apiFetch("/api/flavors", { method: "POST", body: JSON.stringify(input) });
}

export async function updateFlavor(id: number, input: Partial<{ name: string; category: string | null; isActive: boolean; sortOrder: number }>): Promise<{ flavor: Flavor }> {
  return apiFetch(`/api/flavors/${id}`, { method: "PUT", body: JSON.stringify(input) });
}

export async function deleteFlavor(id: number): Promise<{ ok: boolean }> {
  return apiFetch(`/api/flavors/${id}`, { method: "DELETE" });
}

export async function reorderFlavors(ids: number[]): Promise<{ ok: boolean }> {
  return apiFetch("/api/flavors/reorder", { method: "POST", body: JSON.stringify({ ids }) });
}

// ── Promociones ───────────────────────────────────────────────────────────────

export type Promotion = {
  id: number;
  businessId: number;
  productId: number | null;
  product?: { id: number; name: string } | null;
  // Alcance: productos y/o categorías. Ambas vacías = toda la tienda.
  productIds: number[];
  categoryIds: number[];
  name: string;
  description?: string | null;
  discountType: "PERCENTAGE" | "FIXED";
  discountValue: number;
  startDate: string;
  endDate: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type PromotionInput = {
  name: string;
  description?: string | null;
  discountType: "PERCENTAGE" | "FIXED";
  discountValue: number;
  startDate: string;
  endDate: string;
  productIds?: number[];
  categoryIds?: number[];
  isActive?: boolean;
};

export async function listPromotions(): Promise<{ promotions: Promotion[] }> {
  return apiFetch("/api/promotions");
}

export async function createPromotion(input: PromotionInput): Promise<{ promotion: Promotion }> {
  return apiFetch("/api/promotions", { method: "POST", body: JSON.stringify(input) });
}

export async function updatePromotion(id: number, input: Partial<PromotionInput>): Promise<{ promotion: Promotion }> {
  return apiFetch(`/api/promotions/${id}`, { method: "PATCH", body: JSON.stringify(input) });
}

export async function deletePromotion(id: number): Promise<{ ok: boolean }> {
  return apiFetch(`/api/promotions/${id}`, { method: "DELETE" });
}

// ── Variantes generalizadas ───────────────────────────────────────────────────

export type VariantOptionData = {
  id: number;
  name: string;
  priceAdjust: number;
  sortOrder: number;
  isActive: boolean;
};

export type VariantGroupData = {
  id: number;
  name: string;
  required: boolean;
  multiSelect: boolean;
  sortOrder: number;
  isActive: boolean;
  options: VariantOptionData[];
  productLinks: { productId: number }[];
};

export async function listVariantGroups(): Promise<{ variantGroups: VariantGroupData[] }> {
  return apiFetch("/api/variant-groups");
}

export async function createVariantGroup(input: { name: string; required?: boolean; multiSelect?: boolean; sortOrder?: number }): Promise<{ variantGroup: VariantGroupData }> {
  return apiFetch("/api/variant-groups", { method: "POST", body: JSON.stringify(input) });
}

export async function updateVariantGroup(id: number, input: Partial<{ name: string; required: boolean; multiSelect: boolean; sortOrder: number; isActive: boolean }>): Promise<{ variantGroup: VariantGroupData }> {
  return apiFetch(`/api/variant-groups/${id}`, { method: "PATCH", body: JSON.stringify(input) });
}

export async function deleteVariantGroup(id: number): Promise<{ ok: boolean }> {
  return apiFetch(`/api/variant-groups/${id}`, { method: "DELETE" });
}

export async function addVariantOption(groupId: number, input: { name: string; priceAdjust?: number; sortOrder?: number }): Promise<{ option: VariantOptionData }> {
  return apiFetch(`/api/variant-groups/${groupId}/options`, { method: "POST", body: JSON.stringify(input) });
}

export async function updateVariantOption(groupId: number, optId: number, input: Partial<{ name: string; priceAdjust: number; sortOrder: number; isActive: boolean }>): Promise<{ option: VariantOptionData }> {
  return apiFetch(`/api/variant-groups/${groupId}/options/${optId}`, { method: "PATCH", body: JSON.stringify(input) });
}

export async function deleteVariantOption(groupId: number, optId: number): Promise<{ ok: boolean }> {
  return apiFetch(`/api/variant-groups/${groupId}/options/${optId}`, { method: "DELETE" });
}

export async function setVariantGroupProducts(groupId: number, productIds: number[]): Promise<{ ok: boolean; productIds: number[] }> {
  return apiFetch(`/api/variant-groups/${groupId}/products`, { method: "PUT", body: JSON.stringify({ productIds }) });
}

// ── Pedidos ───────────────────────────────────────────────────────────────────

export type OrderItem = {
  id: number;
  productId?: number | null;
  nameSnapshot: string;
  priceSnapshot: number | null;
  qty: number; // almacenado como qty*100 (0.25 kg → 25)
  product?: { id: number; imageUrl: string | null; images?: string[] } | null;
};

export type Order = {
  id: number;
  /** Número propio del negocio (#1, #2…). Puede faltar en datos muy viejos. */
  number?: number | null;
  status: "NEW" | "DONE" | "CANCELLED";
  note: string | null;
  discount?: number | null;
  discountLabel?: string | null;
  /** Datos del formulario del pedido, en el orden en que se pidieron. */
  customerData?: { label: string; value: string }[] | null;
  createdAt: string;
  items: OrderItem[];
};

export type OrderCreateInput = {
  businessSlug: string;
  items: { productId?: number; nameSnapshot: string; priceSnapshot: number | null; qty: number; qtyUnits?: number }[];
  note?: string | null;
  orderMode?: string | null;
};

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3001";

export async function createOrderPublic(input: OrderCreateInput): Promise<{ order: Order }> {
  const res = await fetch(`${API_BASE_URL}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error("Error registrando pedido");
  return res.json();
}

export async function listOrders(params?: { status?: string; limit?: number }): Promise<{ orders: Order[] }> {
  const qs = new URLSearchParams();
  if (params?.status) qs.set("status", params.status);
  if (params?.limit) qs.set("limit", String(params.limit));
  return apiFetch(`/api/orders${qs.toString() ? `?${qs}` : ""}`);
}

export async function updateOrderStatus(id: number, status: "NEW" | "DONE" | "CANCELLED"): Promise<{ order: Order }> {
  return apiFetch(`/api/orders/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
}

export async function deleteOrder(id: number): Promise<{ ok: boolean }> {
  return apiFetch(`/api/orders/${id}`, { method: "DELETE" });
}

/* ── Avisos de pedido nuevo (push + mail) ── */
export type OrderEmailNotify = { enabled: boolean; to: string | null; ownerEmail: string };
export type OrderNotifySettings = {
  email: OrderEmailNotify;
  push: { publicKey: string | null; devices: number };
};

export async function getOrderNotifications(): Promise<OrderNotifySettings> {
  return apiFetch(`/api/orders/notifications`);
}

export async function updateOrderNotifications(input: { emailEnabled?: boolean; emailTo?: string | null }): Promise<{ email: OrderEmailNotify }> {
  return apiFetch(`/api/orders/notifications`, { method: "PATCH", body: JSON.stringify(input) });
}

export async function subscribeOrderPush(subscription: PushSubscriptionJSON): Promise<{ ok: boolean; devices: number }> {
  return apiFetch(`/api/orders/notifications/push`, { method: "POST", body: JSON.stringify({ subscription }) });
}

export async function unsubscribeOrderPush(endpoint: string): Promise<{ ok: boolean; devices: number }> {
  return apiFetch(`/api/orders/notifications/push`, { method: "DELETE", body: JSON.stringify({ endpoint }) });
}

export async function testOrderNotifications(): Promise<{ push: { sent: number; total?: number }; email: boolean }> {
  return apiFetch(`/api/orders/notifications/test`, { method: "POST" });
}

/** Normalizadores (aguantan respuestas distintas) */
function pickArray<T>(data: any, key: string): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && Array.isArray(data[key])) return data[key] as T[];
  return [];
}
function pickEntity<T>(data: any, key: string): T {
  return data && data[key] ? (data[key] as T) : (data as T);
}

/** CATEGORIES **/
export async function listCategories(): Promise<{ categories: Category[]; business: BusinessCtx }> {
  const business = await ensureBusinessCtx();
  const raw = await apiFetch<any>(`/api/business/${business.id}/categories`);
  const categories = pickArray<Category>(raw, "categories");
  return { categories, business };
}

// ✅ ahora soporta objeto completo (como tu UI ya lo manda)
export function createCategory(input: string): Promise<Category>;
export function createCategory(input: {
  name: string;
  sortOrder?: number;
  imageUrl?: string | null;
  isActive?: boolean;
}): Promise<Category>;
export async function createCategory(input: any): Promise<Category> {
  const business = await ensureBusinessCtx();

  const payload =
    typeof input === "string"
      ? { name: String(input).trim() }
      : {
          name: String(input?.name ?? "").trim(),
          sortOrder: input?.sortOrder,
          imageUrl: input?.imageUrl ?? null,
          isActive: input?.isActive,
        };

  if (!payload.name) throw new Error("name es obligatorio");

  // limpiar undefined para no mandar basura
  Object.keys(payload).forEach((k) => (payload as any)[k] === undefined && delete (payload as any)[k]);

  const raw = await apiFetch<any>(`/api/business/${business.id}/categories`, {
    method: "POST",
    body: JSON.stringify(payload),
  });

  return pickEntity<Category>(raw, "category");
}

export async function updateCategory(
  categoryId: number,
  input: Partial<Pick<Category, "name" | "imageUrl" | "isActive" | "sortOrder">>
): Promise<Category> {
  const raw = await apiFetch<any>(`/api/categories/${categoryId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });

  return pickEntity<Category>(raw, "category");
}

export async function deleteCategory(categoryId: number): Promise<void> {
  await apiFetch<void>(`/api/categories/${categoryId}`, { method: "DELETE" });
}

/** SUPER CATEGORIES **/
export async function listSuperCategories(): Promise<{ superCategories: SuperCategory[] }> {
  const business = await ensureBusinessCtx();
  const raw = await apiFetch<any>(`/api/business/${business.id}/super-categories`);
  return { superCategories: raw.superCategories ?? [] };
}

export async function createSuperCategory(input: { name: string; sortOrder?: number }): Promise<SuperCategory> {
  const business = await ensureBusinessCtx();
  const raw = await apiFetch<any>(`/api/business/${business.id}/super-categories`, {
    method: "POST",
    body: JSON.stringify(input),
  });
  return pickEntity<SuperCategory>(raw, "superCategory");
}

export async function updateSuperCategory(id: number, input: Partial<Pick<SuperCategory, "name" | "sortOrder" | "isActive">>): Promise<SuperCategory> {
  const raw = await apiFetch<any>(`/api/super-categories/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
  return pickEntity<SuperCategory>(raw, "superCategory");
}

export async function deleteSuperCategory(id: number): Promise<void> {
  await apiFetch<void>(`/api/super-categories/${id}`, { method: "DELETE" });
}

/** PRODUCTS **/
export async function listProducts(): Promise<{ products: Product[]; business: BusinessCtx }> {
  const business = await ensureBusinessCtx();
  const raw = await apiFetch<any>(`/api/business/${business.id}/products`);
  const products = pickArray<Product>(raw, "products");
  return { products, business };
}

export async function createProduct(input: {
  name: string;
  price: number | null;
  categoryId?: number | null;
  description?: string | null;
  imageUrl?: string | null;
  sortOrder?: number;
}): Promise<Product> {
  const business = await ensureBusinessCtx();

  const raw = await apiFetch<any>(`/api/business/${business.id}/products`, {
    method: "POST",
    body: JSON.stringify(input),
  });

  return pickEntity<Product>(raw, "product");
}

export async function uploadImage(file: File): Promise<string> {
  const fd = new FormData();
  fd.append("file", file);

  const data = await apiFetch<{ url: string }>("/api/uploads", {
    method: "POST",
    body: fd,
  });

  return data.url;
}

/** Sube un audio (música de fondo del menú) y devuelve su URL pública. */
export async function uploadAudio(file: File): Promise<string> {
  const fd = new FormData();
  fd.append("file", file);
  const data = await apiFetch<{ url: string }>("/api/uploads/audio", { method: "POST", body: fd });
  return data.url;
}

export async function updateProduct(productId: number, input: Partial<Product>): Promise<Product> {
  const raw = await apiFetch<any>(`/api/products/${productId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });

  return pickEntity<Product>(raw, "product");
}

export async function deleteProduct(productId: number): Promise<void> {
  await apiFetch<void>(`/api/products/${productId}`, { method: "DELETE" });
}


/* =========================
  PRODUCTS BULK (EDITOR MASIVO)
========================= */

export type ProductWithCategory = Product & {
  category?: { id: number; name: string } | null;
};

export async function listProductsBulk(params?: {
  categoryId?: number;
  search?: string;
  status?: "ACTIVE" | "INACTIVE";
  sortBy?: "name" | "price" | "createdAt" | "sortOrder" | "stock";
  sortOrder?: "asc" | "desc";
}): Promise<{
  products: ProductWithCategory[];
  meta: { total: number; active: number; inactive: number };
  business: BusinessCtx;
}> {
  const business = await ensureBusinessCtx();

  const queryParams = new URLSearchParams();
  if (params?.categoryId) queryParams.set("categoryId", String(params.categoryId));
  if (params?.search) queryParams.set("search", params.search);
  if (params?.status) queryParams.set("status", params.status);
  if (params?.sortBy) queryParams.set("sortBy", params.sortBy);
  if (params?.sortOrder) queryParams.set("sortOrder", params.sortOrder);

  const queryString = queryParams.toString();
  const url = `/api/business/${business.id}/products/bulk${queryString ? `?${queryString}` : ""}`;

  const raw = await apiFetch<{
    products: ProductWithCategory[];
    meta: { total: number; active: number; inactive: number };
  }>(url);

  return {
    products: raw.products,
    meta: raw.meta,
    business,
  };
}

export async function updateProductsBulk(updates: Array<{
  id: number;
  name?: string;
  price?: number | null;
  cost?: number | null;
  status?: "ACTIVE" | "INACTIVE";
  categoryId?: number | null;
  description?: string | null;
  imageUrl?: string | null | undefined;
  // null = ilimitado; viene como string decimal ("12.50").
  stock?: number | string | null;
  sortOrder?: number;
}>): Promise<{ message: string; products: Product[] }> {
  const raw = await apiFetch<{ message: string; products: Product[] }>("/api/products/bulk", {
    method: "PATCH",
    body: JSON.stringify({ updates }),
  });

  return raw;
}


export async function listProductLabels(): Promise<string[]> {
  const business = await ensureBusinessCtx();
  const raw = await apiFetch<{ labels: string[] }>(`/api/business/${business.id}/products/labels`);
  return raw.labels ?? [];
}

/* =========================
  SHARE
========================= */

export type ShareInfo = {
  business: { id: number; name: string; slug: string };
  publicPath: string;
  publicUrl: string;
  message: string;
  whatsapp: string | null;
  whatsappShareUrl: string | null;
};

export async function getMyShareInfo(): Promise<ShareInfo> {
  return apiFetch<ShareInfo>("/api/business/me/share");
}



// Tipo Section
export type Section = {
  id: number;
  name: string;
  categoryId: number;
  sortOrder: number;
  isActive: boolean;
};

// Listar secciones de una categoría
export async function listSections(categoryId: number): Promise<Section[]> {
  const business = await ensureBusinessCtx();
  const raw = await apiFetch<{ sections: Section[] }>(
    `/api/business/${business.id}/categories/${categoryId}/sections`
  );
  return raw.sections;
}

// Crear sección
export async function createSection(
  categoryId: number,
  input: { name: string; sortOrder?: number }
): Promise<Section> {
  const business = await ensureBusinessCtx();
  const raw = await apiFetch<{ section: Section }>(
    `/api/business/${business.id}/categories/${categoryId}/sections`,
    {
      method: "POST",
      body: JSON.stringify(input),
    }
  );
  return raw.section;
}

// Actualizar sección
export async function updateSection(
  sectionId: number,
  input: Partial<Pick<Section, "name" | "sortOrder" | "isActive" | "categoryId">>
): Promise<Section> {
  const raw = await apiFetch<{ section: Section }>(`/api/sections/${sectionId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
  return raw.section;
}

// Eliminar sección
export async function deleteSection(sectionId: number): Promise<void> {
  await apiFetch<void>(`/api/sections/${sectionId}`, { method: "DELETE" });
}

/* =========================
  AI CHAT
========================= */

export type AIChatMessage = { role: "user" | "assistant"; content: string };

export type AIAction = {
  tool: string;
  args: Record<string, any>;
  result: Record<string, any>;
};

export async function sendAIChat(
  message: string,
  history: AIChatMessage[]
): Promise<{ message: string; actions: AIAction[] }> {
  return apiFetch("/api/ai/chat", {
    method: "POST",
    body: JSON.stringify({ message, history }),
  });
}

/* =========================
  PAYMENTS / SUBSCRIPTION
========================= */

export type SubscriptionStatus = "PENDING" | "ACTIVE" | "PAUSED" | "CANCELLED";

export type SubscriptionInfo = {
  plan: PlanType | null;
  status: SubscriptionStatus | null;
  cycle: "monthly" | "annual" | null;
  nextPaymentDate: string | null;
  planExpiresAt: string | null;
  setupFeePaid: boolean;
  /** Tiene contratada la actualización semanal de productos (sólo lunes). */
  weeklyUpdates?: boolean;
  weeklyUpdatesPrice?: number;
  prices: {
    BASICO: { monthly: number; annual: number };
    PROFESIONAL: { monthly: number; annual: number };
    PREMIUM: { monthly: number; annual: number };
  };
};

export async function getSubscription(): Promise<SubscriptionInfo> {
  return apiFetch("/api/payments/subscription");
}

export async function cancelSubscription(): Promise<{ message: string }> {
  return apiFetch("/api/payments/subscription", { method: "DELETE" });
}

/**
 * El backend decide por dónde se cobra: mientras la facturación no esté en
 * regla devuelve un link de WhatsApp con el pedido armado, y cuando vuelva a
 * estar activo Mercado Pago devuelve el init_point de siempre.
 */
export type InicioDeCobro =
  | { modo: "whatsapp"; url: string }
  | { modo?: "mercadopago"; init_point: string; subscriptionId: string };

/**
 * A dónde mandar al navegador para terminar de contratar.
 *
 * Si la respuesta no trae destino, corta con un error en vez de navegar: pasarle
 * `undefined` a window.location deja al cliente en un 404, sin pedido ni pista
 * de qué pasó.
 */
export function destinoDeCobro(res: Partial<InicioDeCobro> & Record<string, any>): string {
  const url = res?.modo === "whatsapp" ? res.url : res?.init_point ?? res?.url;
  if (typeof url !== "string" || !url) {
    throw new Error("No pudimos abrir el pago. Escribinos por WhatsApp al 11 7371-3810 y lo resolvemos.");
  }
  return url;
}

export async function createSubscription(plan: string, cycle: string): Promise<InicioDeCobro & { init_point?: string; subscriptionId?: string }> {
  return apiFetch("/api/payments/subscribe", {
    method: "POST",
    body: JSON.stringify({ plan, cycle }),
  });
}

export type FiscalDocType = "DNI" | "CUIT" | "CUIL" | "CF";
export type FiscalCondition = "CF" | "MONOTRIBUTO" | "RI" | "EXENTO";

export type FiscalInfo = {
  fiscalDocType: FiscalDocType | null;
  fiscalDocNumber: string | null;
  fiscalName: string | null;
  fiscalCondition: FiscalCondition | null;
  fiscalAddress: string | null;
};

export async function getFiscalInfo(): Promise<FiscalInfo> {
  return apiFetch("/api/payments/fiscal-info");
}

export async function updateFiscalInfo(data: {
  fiscalDocType: FiscalDocType;
  fiscalDocNumber: string;
  fiscalName: string;
  fiscalCondition: FiscalCondition;
  fiscalAddress?: string | null;
}): Promise<FiscalInfo> {
  return apiFetch("/api/payments/fiscal-info", {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export type InvoiceStatus = "PENDING_INVOICE" | "EMITTED" | "FAILED" | "CANCELLED";

export type Invoice = {
  id: number;
  amount: string | number;
  currency: string;
  status: InvoiceStatus;
  puntoVenta: number | null;
  numeroComprobante: number | null;
  tipoComprobante: number | null;
  cae: string | null;
  emittedAt: string | null;
  createdAt: string;
  errorMessage: string | null;
};

export async function listInvoices(): Promise<{ invoices: Invoice[] }> {
  return apiFetch("/api/payments/invoices");
}

export async function fetchInvoiceHtml(id: number): Promise<string> {
  const token = getToken();
  const res = await fetch(`${API_BASE}/api/payments/invoices/${id}/html`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    credentials: "include",
  });
  if (!res.ok) {
    throw new Error(`Error ${res.status} obteniendo la factura`);
  }
  return res.text();
}

/* =========================
  CARTELES (QR + NFC)
========================= */

export type CartelTipo = "GOOGLE" | "WHATSAPP" | "INSTAGRAM" | "FACEBOOK" | "MENU" | "LINK";

export type Cartel = {
  codigo: string;
  tipo: CartelTipo | null;
  valorRaw: string | null;
  mensajeRaw: string | null;
  destino: string | null;
  negocio: string | null;
  revisar: boolean;
  businessId: number | null;
  email: string | null;
  activado: boolean;
  activadoAt: string | null;
  editadoAt: string | null;
  escaneos: number;
  lote: string | null;
  createdAt: string;
  business?: { id: number; name: string; slug: string } | null;
};

export type CartelLote = { lote: string; cantidad: number };

export type CartelNegocio = { id: number; name: string; slug: string };

export type CartelFiltros = {
  lote?: string;
  estado?: "libres" | "activados";
  tipo?: CartelTipo;
  q?: string;
  revisar?: boolean;
  page?: number;
  limit?: number;
};

export async function adminGenerarLoteCarteles(input: {
  cantidad: number;
  lote: string;
  tipo: CartelTipo;
}): Promise<{ carteles: string[]; lote: string; tipo: CartelTipo; cantidad: number }> {
  return apiFetch("/api/carteles/generar", { method: "POST", body: JSON.stringify(input) });
}

export async function adminListLotesCarteles(): Promise<{ lotes: CartelLote[] }> {
  return apiFetch("/api/carteles/lotes");
}

export async function adminListCarteles(
  filtros: CartelFiltros = {}
): Promise<{ carteles: Cartel[]; total: number; page: number; limit: number }> {
  const params = new URLSearchParams();
  if (filtros.lote) params.set("lote", filtros.lote);
  if (filtros.estado) params.set("estado", filtros.estado);
  if (filtros.tipo) params.set("tipo", filtros.tipo);
  if (filtros.q) params.set("q", filtros.q);
  if (filtros.revisar) params.set("revisar", "true");
  if (filtros.page) params.set("page", String(filtros.page));
  if (filtros.limit) params.set("limit", String(filtros.limit));
  const qs = params.toString();
  return apiFetch(`/api/carteles${qs ? `?${qs}` : ""}`);
}

export async function adminBuscarNegociosCartel(q: string): Promise<{ negocios: CartelNegocio[] }> {
  return apiFetch(`/api/carteles/negocios?q=${encodeURIComponent(q)}`);
}

// Para la tarjeta chica del dashboard del comercio (sesión Nuvio normal)
export type MiCartelResumen = { codigo: string; tipo: CartelTipo | null; activado: boolean } | null;

export async function getMiCartel(): Promise<{ cartel: MiCartelResumen }> {
  return apiFetch("/api/carteles/mio");
}

export async function adminUpdateCartel(
  codigo: string,
  input: Partial<{
    tipo: CartelTipo;
    valorRaw: string;
    mensajeRaw: string | null;
    negocio: string | null;
    businessId: number | null;
    destino: string | null;
    activado: boolean;
    revisar: boolean;
  }>
): Promise<{ cartel: Cartel }> {
  return apiFetch(`/api/carteles/${codigo}`, { method: "PATCH", body: JSON.stringify(input) });
}

export async function adminExportCartelesCsv(lote: string): Promise<string> {
  return apiFetch(`/api/carteles/export?lote=${encodeURIComponent(lote)}`);
}

// Deja el cartel como recién salido del lote (sin activar, sin destino, sin
// PIN y con los escaneos en cero) sin borrarlo: el código sigue impreso en el
// acrílico, así que tiene que seguir existiendo para poder reactivarlo.
export async function adminResetearCartel(codigo: string): Promise<{ cartel: Cartel }> {
  return apiFetch(`/api/carteles/${codigo}/resetear`, { method: "POST" });
}

// Eliminar o resetear varios de una. Va por POST porque manda una lista en el
// body y los proxies tratan mal el body en DELETE.
export async function adminAccionesEnLote(
  accion: "eliminar" | "resetear",
  codigos: string[]
): Promise<{ ok: boolean; accion: string; afectados: number; pedidos: number }> {
  return apiFetch(`/api/carteles/acciones-lote`, {
    method: "POST",
    body: JSON.stringify({ accion, codigos }),
  });
}

// Borrado definitivo. Devuelve el cartel que se borró para poder mostrar en
// el aviso qué se dio de baja.
export async function adminDeleteCartel(codigo: string): Promise<{
  ok: boolean;
  cartel: { codigo: string; negocio: string | null; activado: boolean; escaneos: number; lote: string | null };
}> {
  return apiFetch(`/api/carteles/${codigo}`, { method: "DELETE" });
}

export async function adminRegenerarPinCartel(codigo: string): Promise<{ pin: string; email: string | null }> {
  return apiFetch(`/api/carteles/${codigo}/pin/regenerar`, { method: "POST" });
}

// ── Analytics ───────────────────────────────────────────────────────────────
// qrScans* es el subconjunto de vistas que entró escaneando el código impreso
// (el QR codifica /m/<slug>?src=qr). Las visitas por link o redes quedan
// fuera, así el número responde "¿el cartel sirve?" y no otra cosa.
export type AnalyticsSummaryData = {
  totalViews: number;
  viewsToday: number;
  viewsLast7Days: number;
  viewsLast30Days: number;
  totalClicks: number;
  clicksLast7Days: number;
  qrScansTotal: number;
  qrScansToday: number;
  qrScansLast7Days: number;
  qrScansLast30Days: number;
};

export async function getAnalyticsSummary(businessId: number): Promise<AnalyticsSummaryData> {
  const data = await apiFetch<{ summary: AnalyticsSummaryData }>(
    `/api/analytics/business/${businessId}/summary`
  );
  return data.summary;
}

// Medidas de impresión que soporta el backend (lib/cartelPrint.js → MEDIDAS).
// El arte es apaisado, así que el lado largo va primero: "13x8" es la hoja de
// 8×13 cm puesta horizontal.
// El orden de los lados no es decorativo: "8x13" es una hoja PARADA (plantilla
// vertical propia) y "13x8" una acostada (el arte apaisado de siempre).
export const MEDIDAS_CARTEL = [
  { valor: "original", label: "Tamaño original" },
  { valor: "8x13", label: "8 × 13 cm (vertical)" },
  { valor: "9x14", label: "9 × 14 cm (vertical)" },
  { valor: "13x8", label: "13 × 8 cm (apaisado)" },
  { valor: "14x9", label: "14 × 9 cm (apaisado)" },
] as const;

export type MedidaCartel = (typeof MEDIDAS_CARTEL)[number]["valor"];

// SVG es texto plano (XML) — apiFetch ya lo devuelve tal cual cuando el
// content-type no es JSON, así que alcanza con esto.
export async function adminDownloadCartelSvg(codigo: string, medida: MedidaCartel = "original"): Promise<string> {
  const qs = medida && medida !== "original" ? `?medida=${encodeURIComponent(medida)}` : "";
  return apiFetch(`/api/carteles/${codigo}/svg${qs}`);
}

// El PNG es binario: acá sí hace falta un fetch crudo pidiendo un Blob en
// vez de texto (apiFetch decodificaría los bytes como texto y corrompería
// la imagen).
export async function adminDownloadCartelQrPng(codigo: string): Promise<Blob> {
  const token = getToken();
  // Sin ".png" a proposito: el CDN se queda con las URLs que terminan en una
  // extension de imagen y responde el preflight por su cuenta, sin permitir el
  // header Authorization. Sin extension, el request llega al backend.
  const res = await fetch(`${API_BASE}/api/carteles/${codigo}/qr`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.message || `HTTP ${res.status}`);
  }
  return res.blob();
}

// ── Autogestión pública (sin cuenta Nuvio, sin token de sesión Nuvio) ──────
// Estas NO pasan por apiFetch: no hay que mandar el Bearer de la cuenta
// logueada (si hubiera una en el mismo navegador). El token de "acceso" es
// otra cosa — uno de corta vida, scoped al cartel, que emite /acceso.

async function cartelFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  const ct = res.headers.get("content-type") || "";
  const body = ct.includes("application/json") ? await res.json().catch(() => ({})) : {};
  if (!res.ok) throw new Error(body?.message || `HTTP ${res.status}`);
  return body as T;
}

export type CartelEstado =
  | { estado: "inexistente" }
  | { estado: "libre"; tipo: CartelTipo }
  | { estado: "activado"; tipo: CartelTipo; negocio: string | null };

export async function getCartelEstado(codigo: string): Promise<CartelEstado> {
  return cartelFetch(`/api/carteles/${codigo}/estado`);
}

export async function activarCartelPublic(
  codigo: string,
  input: { valorRaw: string; mensajeRaw?: string; negocio: string; email: string }
): Promise<{ pin: string; destino: string }> {
  // Única excepción a "sin Bearer" de este bloque: si quien activa ya tiene
  // una sesión Nuvio abierta en este navegador, se la mandamos para que el
  // backend pueda vincular el cartel a su negocio de una — el endpoint la
  // toma como pista opcional, nunca la exige (sigue funcionando sin cuenta).
  const token = getToken();
  return cartelFetch(`/api/carteles/${codigo}/activar`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: JSON.stringify(input),
  });
}

export type CartelPropio = {
  codigo: string;
  tipo: CartelTipo;
  valorRaw: string | null;
  mensajeRaw: string | null;
  negocio: string | null;
  destino: string | null;
  escaneos: number;
  email: string | null;
};

export async function accederCartelPublic(codigo: string, pin: string): Promise<{ token: string; cartel: CartelPropio }> {
  return cartelFetch(`/api/carteles/${codigo}/acceso`, { method: "POST", body: JSON.stringify({ pin }) });
}

export async function editarCartelPropio(
  codigo: string,
  token: string,
  input: { valorRaw: string; mensajeRaw?: string; negocio: string }
): Promise<{ cartel: Pick<CartelPropio, "codigo" | "tipo" | "valorRaw" | "mensajeRaw" | "negocio" | "destino" | "escaneos"> }> {
  return cartelFetch(`/api/carteles/${codigo}/destino`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
}

export async function recuperarPinCartel(codigo: string, email: string): Promise<{ message: string }> {
  return cartelFetch(`/api/carteles/${codigo}/pin`, { method: "POST", body: JSON.stringify({ email }) });
}

export type CartelGoogleResultado = { placeId: string; nombre: string; direccion: string };

// ── Reseñas de Google del negocio ─────────────────────────────────────────────

/** Búsqueda de lugares para vincular el negocio (sesión del dueño). */
export async function buscarGoogleLugarDueno(q: string): Promise<{ resultados: CartelGoogleResultado[] }> {
  return apiFetch(`/api/business/me/google-buscar?q=${encodeURIComponent(q)}`);
}

export type GoogleRating =
  | { disponible: false }
  | {
      disponible: true;
      /** null = el lugar todavía no tiene reseñas (NO es un cero). */
      rating: number | null;
      total: number;
      urlResena: string;
      urlVerResenas: string;
    };

/** Puntaje público del negocio en Google, para el menú. */
export async function getGoogleRating(slug: string): Promise<GoogleRating> {
  const res = await fetch(`${API_BASE}/api/menu/${encodeURIComponent(slug)}/google-rating`);
  if (!res.ok) return { disponible: false };
  return res.json();
}

export async function buscarGoogleLugarPublic(codigo: string, q: string): Promise<{ resultados: CartelGoogleResultado[] }> {
  return cartelFetch(`/api/carteles/${codigo}/google-buscar?q=${encodeURIComponent(q)}`);
}