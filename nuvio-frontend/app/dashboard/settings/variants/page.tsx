"use client";

import { PageShell } from "@/components/layout/PageShell";
import { useTheme } from "@/context/ThemeContext";
import VariantsPanel from "./VariantsPanel";

export default function VariantsPage() {
  const { theme } = useTheme();
  const isLight = theme === "light";
  const bg = isLight ? "bg-gray-50 text-gray-900" : "bg-slate-950 text-slate-100";

  return (
    <PageShell>
      <div className={`min-h-screen ${bg} pb-16`}>
        <div className="mx-auto max-w-3xl px-4 py-8">
          <VariantsPanel />
        </div>
      </div>
    </PageShell>
  );
}
