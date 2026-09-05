import { LegalShell } from "@/components/layout/LegalShell";
import { PrivacidadContent } from "./PrivacidadContent";

export const metadata = {
  title: "Política de Privacidad — Nuvio Studio",
  description: "Política de privacidad y tratamiento de datos personales de Nuvio Studio.",
};

export default function PrivacidadPage() {
  return (
    <LegalShell
      titleKey="legal.privacy_title"
      subtitleKey="legal.privacy_subtitle"
    >
      <PrivacidadContent />
    </LegalShell>
  );
}
