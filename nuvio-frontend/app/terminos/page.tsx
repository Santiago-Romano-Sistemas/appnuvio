import { LegalShell } from "@/components/layout/LegalShell";
import { TerminosContent } from "./TerminosContent";

export const metadata = {
  title: "Términos y Condiciones — Nuvio Studio",
  description: "Términos y condiciones de uso de Nuvio Studio.",
};

export default function TerminosPage() {
  return (
    <LegalShell
      titleKey="legal.terms_title"
      subtitleKey="legal.terms_subtitle"
    >
      <TerminosContent />
    </LegalShell>
  );
}
