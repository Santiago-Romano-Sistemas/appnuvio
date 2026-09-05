"use client";

import { useTranslation } from "@/context/LanguageContext";

export function PrivacidadContent() {
  const { t } = useTranslation();

  return (
    <>
      <p>
        {t("privacy.intro_1")} <strong>Nuvio Studio</strong> {t("privacy.intro_2")}{" "}
        <strong>{t("privacy.intro_law")}</strong> {t("privacy.intro_3")}
      </p>

      <h2>1. {t("privacy.s1_title")}</h2>
      <p>{t("privacy.s1_body")}</p>

      <h2>2. {t("privacy.s2_title")}</h2>
      <ul>
        <li><strong>{t("privacy.s2_item1_label")}</strong> {t("privacy.s2_item1_body")}</li>
        <li><strong>{t("privacy.s2_item2_label")}</strong> {t("privacy.s2_item2_body")}</li>
        <li><strong>{t("privacy.s2_item3_label")}</strong> {t("privacy.s2_item3_body")}</li>
        <li>
          <strong>{t("privacy.s2_item4_label")}</strong> {t("privacy.s2_item4_body_1")}{" "}
          <a href="https://www.mercadopago.com.ar" target="_blank" rel="noreferrer">Mercado Pago</a>,{" "}
          {t("privacy.s2_item4_body_2")}
        </li>
        <li><strong>{t("privacy.s2_item5_label")}</strong> {t("privacy.s2_item5_body")}</li>
      </ul>

      <h2>3. {t("privacy.s3_title")}</h2>
      <ul>
        <li>{t("privacy.s3_item1")}</li>
        <li>{t("privacy.s3_item2")}</li>
        <li>{t("privacy.s3_item3")}</li>
        <li>{t("privacy.s3_item4")}</li>
        <li>{t("privacy.s3_item5")}</li>
      </ul>

      <h2>4. {t("privacy.s4_title")}</h2>
      <p>{t("privacy.s4_body")}</p>

      <h2>5. {t("privacy.s5_title")}</h2>
      <p>{t("privacy.s5_body")}</p>
      <ul>
        <li><strong>Mercado Pago</strong> {t("privacy.s5_item1")}</li>
        <li><strong>Supabase</strong> {t("privacy.s5_item2")}</li>
        <li><strong>Google (Gemini)</strong> {t("privacy.s5_item3")}</li>
        <li>{t("privacy.s5_item4")}</li>
        <li><strong>AFIP</strong> {t("privacy.s5_item5")}</li>
      </ul>

      <h2>6. {t("privacy.s6_title")}</h2>
      <p>
        {t("privacy.s6_body_1")} (<code>localStorage</code> /{" "}
        <code>sessionStorage</code>) {t("privacy.s6_body_2")}
      </p>

      <h2>7. {t("privacy.s7_title")}</h2>
      <p>
        {t("privacy.s7_body_1")} <strong>{t("privacy.s7_years")}</strong>{" "}
        {t("privacy.s7_body_2")}
      </p>

      <h2>8. {t("privacy.s8_title")}</h2>
      <p>
        {t("privacy.s8_body_1")} <strong>{t("privacy.s8_body_bold")}</strong>{" "}
        {t("privacy.s8_body_2")}{" "}
        <a href="mailto:nuviostudioarg@gmail.com">nuviostudioarg@gmail.com</a>. {t("privacy.s8_body_3")}
      </p>
      <p><em>{t("privacy.s8_quote1")}</em></p>
      <p><em>{t("privacy.s8_quote2")}</em></p>

      <h2>9. {t("privacy.s9_title")}</h2>
      <p>{t("privacy.s9_body")}</p>

      <h2>10. {t("privacy.s10_title")}</h2>
      <p>{t("privacy.s10_body")}</p>

      <h2>11. {t("privacy.s11_title")}</h2>
      <p>{t("privacy.s11_body")}</p>

      <h2>12. {t("privacy.s12_title")}</h2>
      <p>
        {t("privacy.s12_body")}{" "}
        <a href="mailto:nuviostudioarg@gmail.com">nuviostudioarg@gmail.com</a>.
      </p>
    </>
  );
}
