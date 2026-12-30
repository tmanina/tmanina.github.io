"use client"

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import { languageFor, languageKey, translator, type Language } from "@/lib/languages"
import { useChoice } from "./use-appearance"

const fallback = languageFor(null)
const LanguageContext = createContext({
  language: fallback.id as Language,
  dir: fallback.dir as "ltr" | "rtl",
  t: translator(fallback),
  configured: false,
  setLanguage: (_next: Language): boolean => false,
})

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [stored, setLanguage] = useChoice(languageKey)
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  const locale = languageFor(ready ? stored : null)
  const t = useMemo(() => translator(locale), [locale])
  useEffect(() => {
    document.documentElement.lang = locale.id
    document.documentElement.dir = locale.dir
  }, [locale])
  return (
    <LanguageContext.Provider value={{ language: locale.id, dir: locale.dir, t, setLanguage, configured: ready && stored === locale.id }}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage() {
  return useContext(LanguageContext)
}

export function Label({ children }: { children: string }) {
  return <>{useLanguage().t(children)}</>
}
