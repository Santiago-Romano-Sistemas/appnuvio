"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from "react";

export type Locale = "es" | "en";

type LangCtxType = {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
};

const LangCtx = createContext<LangCtxType>({
  locale: "es",
  setLocale: () => {},
  t: (k) => k,
});

// Translations are loaded lazily to avoid bundle size issues
const cache: Partial<Record<Locale, Record<string, string>>> = {};

async function loadTranslations(locale: Locale): Promise<Record<string, string>> {
  if (cache[locale]) return cache[locale]!;
  const mod = await import(`@/lib/i18n/${locale}.json`);
  cache[locale] = mod.default as Record<string, string>;
  return cache[locale]!;
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("es");
  const [translations, setTranslations] = useState<Record<string, string>>({});

  useEffect(() => {
    const saved = localStorage.getItem("nuvio_lang") as Locale | null;
    const initial: Locale = saved === "en" ? "en" : "es";
    setLocaleState(initial);
    loadTranslations(initial).then(setTranslations);
  }, []);

  function setLocale(l: Locale) {
    localStorage.setItem("nuvio_lang", l);
    setLocaleState(l);
    loadTranslations(l).then(setTranslations);
  }

  function t(key: string, params?: Record<string, string | number>): string {
    let str = translations[key] ?? key;
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        str = str.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
      });
    }
    return str;
  }

  return <LangCtx.Provider value={{ locale, setLocale, t }}>{children}</LangCtx.Provider>;
}

export function useTranslation() {
  return useContext(LangCtx);
}
