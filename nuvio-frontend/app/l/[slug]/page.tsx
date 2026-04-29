import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { LinkPageClient } from "./LinkPageClient";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3001";

async function fetchPublicLinkPage(slug: string) {
  try {
    const res = await fetch(`${API_BASE}/api/link-pages/${slug}`, { cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    return data.linkPage;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const page = await fetchPublicLinkPage(slug);
  if (!page) {
    return { title: "Página no encontrada — Nuvio Links" };
  }
  return {
    title: `${page.title} — Nuvio Links`,
    description: page.bio || `Mirá todos los links de ${page.title}`,
    openGraph: {
      title: page.title,
      description: page.bio || "",
      images: page.avatarUrl ? [page.avatarUrl] : [],
    },
  };
}

export default async function PublicLinkPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const linkPage = await fetchPublicLinkPage(slug);
  if (!linkPage) notFound();

  return <LinkPageClient slug={slug} linkPage={linkPage} />;
}
