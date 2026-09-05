"use client";

import { useTranslation } from "@/context/LanguageContext";

export function TerminosContent() {
  const { t } = useTranslation();

  return (
    <>
      <p>
        {t("terms.intro_1")} <strong>Nuvio Studio</strong>{" "}
        {t("terms.intro_2")} {t("terms.intro_3")}
      </p>

      <h2>1. {t("terms.s1_title")}</h2>
      <p>{t("terms.s1_body")}</p>

      <h2>2. {t("terms.s2_title")}</h2>
      <p>{t("terms.s2_body")}</p>

      <h2>3. {t("terms.s3_title")}</h2>
      <p>{t("terms.s3_body")}</p>

      <h2>4. {t("terms.s4_title")}</h2>
      <ul>
        <li>{t("terms.s4_item1")}</li>
        <li>
          {t("terms.s4_item2_1")} <strong>Mercado Pago</strong> {t("terms.s4_item2_2")}
        </li>
        <li>{t("terms.s4_item3")}</li>
        <li>{t("terms.s4_item4")}</li>
      </ul>

      <h2>5. {t("terms.s5_title")}</h2>
      <p>{t("terms.s5_body")}</p>

      <h2>6. {t("terms.s6_title")}</h2>
      <p>
        {t("terms.s6_body_1")} <strong>{t("terms.s6_body_bold")}</strong>{" "}
        {t("terms.s6_body_2")} <a href="/arrepentimiento">{t("terms.s6_link")}</a>{" "}
        {t("terms.s6_body_3")}
      </p>

      <h2>7. {t("terms.s7_title")}</h2>
      <ul>
        <li>{t("terms.s7_item1")}</li>
        <li>{t("terms.s7_item2")}</li>
        <li>{t("terms.s7_item3")}</li>
      </ul>

      <h2>8. {t("terms.s8_title")}</h2>
      <p>{t("terms.s8_body")}</p>

      <h2>9. {t("terms.s9_title")}</h2>
      <p>{t("terms.s9_body")}</p>

      <h2>10. {t("terms.s10_title")}</h2>
      <p>{t("terms.s10_body")}</p>

      <h2>11. {t("terms.s11_title")}</h2>
      <p>
        {t("terms.s11_body_1")} <strong>Mercado Pago</strong> {t("terms.s11_body_2")}{" "}
        <strong>Supabase</strong> {t("terms.s11_body_3")} <strong>Google Gemini</strong>{" "}
        {t("terms.s11_body_4")}
      </p>

      <h2>12. {t("terms.s12_title")}</h2>
      <p>{t("terms.s12_body")}</p>

      <h2>13. {t("terms.s13_title")}</h2>
      <p>{t("terms.s13_body")}</p>

      <h2>14. {t("terms.s14_title")}</h2>
      <p>
        {t("terms.s14_body")}{" "}
        <a href="mailto:leandrogromano@gmail.com">leandrogromano@gmail.com</a>.
      </p>
    </>
  );
}
