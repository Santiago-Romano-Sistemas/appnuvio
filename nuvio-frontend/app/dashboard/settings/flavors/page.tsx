"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Sabores se movieron a /dashboard/categories (tab "Sabores").
// Mantengo esta página como redirect para no romper accesos directos.
export default function FlavorsRedirect() {
  const router = useRouter();
  useEffect(() => { router.replace("/dashboard/categories?tab=sabores"); }, [router]);
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-300">
      <p className="text-sm">Redirigiendo a Categorías…</p>
    </div>
  );
}
