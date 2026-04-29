// app/m/[slug]/page.tsx
import type { Metadata } from "next";
import { waChatLink } from "@/lib/share";
import PublicMenuClient from "./PublicMenuClient";
import type { MenuCategory, MenuProduct, MenuResponse, MenuSection, MenuSuperCategory } from "./types";

function num(v: any, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function bySortOrderThenId(a: any, b: any) {
  const ao = num(a?.sortOrder, 0);
  const bo = num(b?.sortOrder, 0);
  if (ao !== bo) return ao - bo;
  return num(a?.id, 0) - num(b?.id, 0);
}

async function fetchMenu(slug: string): Promise<MenuResponse> {
  const apiBase =
    process.env.NEXT_PUBLIC_API_BASE_URL ??
    process.env.API_BASE_URL ??
    "http://localhost:3001";

  const res = await fetch(`${apiBase}/api/menu/${encodeURIComponent(slug)}`, {
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`No se pudo cargar el menú (${res.status}): ${text}`);
  }

  return (await res.json()) as MenuResponse;
}

export async function generateMetadata({
  params,
}: {
  params: { slug: string } | Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await Promise.resolve(params);
  try {
    const data = await fetchMenu(slug);
    const b = data.business;
    const title = b.name ?? "Menú";
    const description = (b as any).description || `Mirá el menú de ${title}`;
    const image = (b as any).logo || undefined;
    const appBase = process.env.NEXT_PUBLIC_APP_URL ?? "";
    const url = `${appBase}/m/${slug}`;
    return {
      title,
      description,
      openGraph: {
        title,
        description,
        url,
        type: "website",
        ...(image ? { images: [{ url: image }] } : {}),
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        ...(image ? { images: [image] } : {}),
      },
    };
  } catch {
    return { title: "Menú" };
  }
}

function processCategory(c: any): MenuCategory {
  const sections: MenuSection[] = [...(c.sections ?? [])]
    .map((s: any) => ({
      ...s,
      products: [...(s.products ?? [])]
        .filter((p: any) => (p.status ?? "ACTIVE") === "ACTIVE")
        .sort(bySortOrderThenId),
    }))
    .filter((s) => s.products.length > 0)
    .sort(bySortOrderThenId);

  const products = [...(c.products ?? [])]
    .filter((p: any) => (p.status ?? "ACTIVE") === "ACTIVE")
    .sort(bySortOrderThenId);

  return { ...c, sections, products };
}

export default async function PublicMenuPage({
  params,
}: {
  params: { slug: string } | Promise<{ slug: string }>;
}) {
  const { slug } = await Promise.resolve(params);

  try {
    const data = await fetchMenu(slug);
    const waBase = waChatLink(data.business.whatsapp);

    // Super categorías con sus categorías procesadas
    const superCategories: MenuSuperCategory[] = [...(data.superCategories ?? [])]
      .map((sc) => ({
        ...sc,
        categories: [...(sc.categories ?? [])]
          .map(processCategory)
          .filter((c) => c.sections!.length > 0 || c.products.length > 0)
          .sort(bySortOrderThenId),
      }))
      .filter((sc) => sc.categories.length > 0)
      .sort(bySortOrderThenId);

    // Categorías sin super categoría
    const categories: MenuCategory[] = [...(data.categories ?? [])]
      .map(processCategory)
      .filter((c) => c.sections!.length > 0 || c.products.length > 0)
      .sort(bySortOrderThenId);

    const ungroupedProducts: MenuProduct[] = [...(data.ungroupedProducts ?? [])]
      .filter((p) => (p.status ?? "ACTIVE") === "ACTIVE")
      .sort(bySortOrderThenId);

    return (
      <PublicMenuClient
        slug={slug}
        business={data.business}
        waBase={waBase}
        superCategories={superCategories}
        categories={categories}
        ungroupedProducts={ungroupedProducts}
        flavors={data.flavors ?? []}
        promotions={data.promotions ?? []}
        variantGroups={data.variantGroups ?? []}
      />
    );
  } catch (err: any) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
          <h1 className="text-xl font-semibold">Menú no disponible</h1>
          <p className="mt-2 text-sm text-slate-300">
            {err?.message || "No se pudo cargar el menú."}
          </p>
          <p className="mt-3 text-xs text-slate-500">
            Si sos el dueño, revisá que el slug exista y que el backend esté corriendo.
          </p>
        </div>
      </div>
    );
  }
}
