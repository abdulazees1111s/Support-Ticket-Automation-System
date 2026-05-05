"use client";

import { createContext, useContext, useMemo, useState } from "react";

interface LocaleContextValue {
  locale: string;
  setLocale: (locale: string) => void;
  t: (labels: Record<string, Record<string, string>> | undefined, key: string, fallback: string) => string;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocale] = useState("en");
  const value = useMemo<LocaleContextValue>(() => ({
    locale,
    setLocale,
    t: (labels, key, fallback) => labels?.[locale]?.[key] ?? labels?.en?.[key] ?? fallback
  }), [locale]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const context = useContext(LocaleContext);
  if (!context) throw new Error("useLocale must be used inside LocaleProvider");
  return context;
}
