"use client";

import { useEffect } from "react";
import { LinkPagePreview, publicToPreview } from "@/components/links/LinkPagePreview";
import { trackLinkPageView, trackLinkBlockClick, type PublicLinkPage } from "@/lib/linksApi";

export function LinkPageClient({ slug, linkPage }: { slug: string; linkPage: PublicLinkPage }) {
  useEffect(() => {
    trackLinkPageView(slug);
  }, [slug]);

  return (
    <LinkPagePreview
      data={publicToPreview(linkPage)}
      onBlockClick={(b) => trackLinkBlockClick(slug, b.id)}
    />
  );
}
