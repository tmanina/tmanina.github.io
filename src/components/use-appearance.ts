"use client"

import { useEffect, useState } from "react"
import { fontKey, fonts } from "@/lib/appearance"
import { languageKey } from "@/lib/languages"

const changed = "tmanina-appearance-changed"
type Preference = "quran_night_mode" | "vibrationEnabled" | "tmanina_tasbih_sound" | typeof fontKey | typeof languageKey
type Change = { key: Preference; value: string | null }

function read(key: Preference) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function useChoice(key: Preference) {
  const [value, setValue] = useState(() => read(key))
  useEffect(() => {
    function update(next: string | null) {
      setValue(next)
      if (key === fontKey) {
        if (next && fonts.some((font) => font.id === next)) document.documentElement.dataset.uiFont = next
        else delete document.documentElement.dataset.uiFont
      }
    }
    function local(event: Event) {
      const detail = (event as CustomEvent<Change>).detail
      if (detail.key === key) update(detail.value)
    }
    function external(event: StorageEvent) {
      if (event.key === key || event.key === null) update(read(key))
    }
    update(read(key))
    window.addEventListener(changed, local)
    window.addEventListener("storage", external)
    return () => {
      window.removeEventListener(changed, local)
      window.removeEventListener("storage", external)
    }
  }, [key])
  function save(next: string | null) {
    let saved = true
    try {
      if (next === null) localStorage.removeItem(key)
      else localStorage.setItem(key, next)
    } catch {
      saved = false
    }
    window.dispatchEvent(new CustomEvent<Change>(changed, { detail: { key, value: next } }))
    return saved
  }
  return [value, save] as const
}

export function useInterfaceFont() {
  const [value, save] = useChoice(fontKey)
  return [fonts.find((font) => font.id === value)?.id, save] as const
}

export function useMushafTheme() {
  const [value, save] = useChoice("quran_night_mode")
  const mode = value === "true" ? "dark" : value === "false" ? "light" : "auto"
  const night =
    mode === "auto"
      ? typeof document !== "undefined" && document.documentElement.classList.contains("dark")
      : mode === "dark"
  return {
    mode,
    night,
    setMode: (next: "light" | "dark" | "auto") => save(next === "auto" ? null : String(next === "dark")),
  }
}

export function useBeadPreference(key: "vibrationEnabled" | "tmanina_tasbih_sound") {
  const [value, save] = useChoice(key)
  const enabled = value === "true" || (value !== "false" && key === "vibrationEnabled")
  return [enabled, () => save(String(!enabled))] as const
}
