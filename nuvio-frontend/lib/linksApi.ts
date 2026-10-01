// nuvio-frontend/lib/linksApi.ts — API client para Nuvio Links
import { getToken } from "@/lib/auth";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3001";

async function readErrorText(res: Response) {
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

async function authedFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData)) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });

  if (!res.ok) {
    const msg = await readErrorText(res);
    throw new Error(msg || `Error ${res.status}`);
  }
  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) return res.json();
  return res.text() as unknown as T;
}

/* ─── Tipos ─── */

export type LinkBlockType = "LINK" | "YOUTUBE" | "INSTAGRAM" | "SPOTIFY";
export type LinksPlan = "FREE" | "PRO" | "BUSINESS";

export type LinkBlock = {
  id: number;
  type: LinkBlockType;
  title: string;
  url: string | null;
  icon: string | null;
  sortOrder: number;
  isActive: boolean;
  config: any | null;
};

export type LinkPageTheme = {
  palette?: string;
  accent?: string;
  bgStyle?: string;
  fontFamily?: string;
  buttonShape?: "pill" | "rounded" | "square";
  bannerUrl?: string | null;
};

export type LinkPage = {
  id: number;
  slug: string;
  title: string;
  bio: string | null;
  avatarUrl: string | null;
  theme: LinkPageTheme | null;
  plan: LinksPlan;
  subscriptionStatus: "PENDING" | "ACTIVE" | "PAUSED" | "CANCELLED";
  subscriptionCycle: "monthly" | "annual" | null;
  planExpiresAt: string | null;
  isActive: boolean;
  blocks: LinkBlock[];
};

export type PublicLinkPage = {
  id: number;
  slug: string;
  title: string;
  bio: string | null;
  avatarUrl: string | null;
  theme: LinkPageTheme | null;
  blocks: Array<Omit<LinkBlock, "isActive">>;
};

/* ─── Editor (autenticado) ─── */

export async function getMyLinkPage(): Promise<{ linkPage: LinkPage | null }> {
  return authedFetch("/api/link-pages/me");
}

export async function upsertMyLinkPage(data: {
  slug?: string;
  title: string;
  bio?: string | null;
  avatarUrl?: string | null;
  theme?: LinkPageTheme | null;
}): Promise<{ linkPage: LinkPage }> {
  return authedFetch("/api/link-pages/me", { method: "PUT", body: JSON.stringify(data) });
}

export async function createBlock(data: {
  type: LinkBlockType;
  title: string;
  url?: string | null;
  icon?: string | null;
  config?: any;
}): Promise<{ block: LinkBlock }> {
  return authedFetch("/api/link-pages/me/blocks", { method: "POST", body: JSON.stringify(data) });
}

export async function updateBlock(id: number, data: Partial<Omit<LinkBlock, "id" | "sortOrder">>): Promise<{ block: LinkBlock }> {
  return authedFetch(`/api/link-pages/me/blocks/${id}`, { method: "PUT", body: JSON.stringify(data) });
}

export async function deleteBlock(id: number): Promise<{ ok: boolean }> {
  return authedFetch(`/api/link-pages/me/blocks/${id}`, { method: "DELETE" });
}

export async function reorderBlocks(ids: number[]): Promise<{ ok: boolean }> {
  return authedFetch("/api/link-pages/me/blocks/reorder", { method: "POST", body: JSON.stringify({ ids }) });
}

/* ─── Analytics ─── */

export type LinksAnalytics = {
  totalViews: number;
  totalClicks: number;
  days: number;
  clicksByBlock: Array<{ blockId: number; title: string; type: LinkBlockType | null; clicks: number }>;
  viewsByDay: Array<{ day: string; views: number }>;
};

export async function getLinksAnalytics(days = 30): Promise<LinksAnalytics> {
  return authedFetch(`/api/link-pages/me/analytics?days=${days}`);
}

/* ─── Suscripción Links ─── */

export type LinksSubscriptionInfo = {
  product: "LINKS";
  plan: LinksPlan | null;
  status: "PENDING" | "ACTIVE" | "PAUSED" | "CANCELLED" | null;
  cycle: "monthly" | "annual" | null;
  nextPaymentDate: string | null;
  planExpiresAt: string | null;
  setupFeePaid: boolean;
  prices: Record<string, { monthly: number; annual: number }>;
};

export async function getLinksSubscription(): Promise<LinksSubscriptionInfo> {
  return authedFetch("/api/payments/subscription?product=links");
}

export async function subscribeLinks(
  plan: "PRO" | "BUSINESS",
  cycle: "monthly" | "annual"
): Promise<{ modo?: "whatsapp" | "mercadopago"; url?: string; init_point?: string; subscriptionId?: string }> {
  return authedFetch("/api/payments/subscribe?product=links", {
    method: "POST",
    body: JSON.stringify({ product: "links", plan, cycle }),
  });
}

export async function cancelLinksSubscription(): Promise<{ message: string }> {
  return authedFetch("/api/payments/subscription?product=links", { method: "DELETE" });
}

/* ─── Público (sin auth) ─── */

export async function getPublicLinkPage(slug: string): Promise<{ linkPage: PublicLinkPage }> {
  const res = await fetch(`${API_BASE}/api/link-pages/${slug}`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Error ${res.status}`);
  return res.json();
}

export function trackLinkPageView(slug: string) {
  const url = `${API_BASE}/api/link-pages/${slug}/view`;
  if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
    try {
      navigator.sendBeacon(url, new Blob(["{}"], { type: "application/json" }));
      return;
    } catch {}
  }
  fetch(url, { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => {});
}

export function trackLinkBlockClick(slug: string, blockId: number) {
  const url = `${API_BASE}/api/link-pages/${slug}/click/${blockId}`;
  if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
    try {
      navigator.sendBeacon(url, new Blob(["{}"], { type: "application/json" }));
      return;
    } catch {}
  }
  fetch(url, { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => {});
}
