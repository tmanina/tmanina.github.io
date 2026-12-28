import { act, renderHook } from "@testing-library/react"
import { afterEach, expect, it } from "vitest"
import { fontKey, fontScript } from "@/lib/appearance"
import { useBeadPreference, useInterfaceFont, useMushafTheme } from "./use-appearance"

afterEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.uiFont
  document.documentElement.classList.remove("dark")
})

it("restores only known fonts and can reset the interface", () => {
  localStorage.setItem(fontKey, "unknown")
  const bootstrap = new Function(fontScript)
  bootstrap()
  expect(document.documentElement.dataset.uiFont).toBeUndefined()
  localStorage.setItem(fontKey, "amiri")
  bootstrap()
  expect(document.documentElement.dataset.uiFont).toBe("amiri")
  const { result } = renderHook(useInterfaceFont)
  act(() => {
    result.current[1]("tajawal")
  })
  expect(document.documentElement.dataset.uiFont).toBe("tajawal")
  act(() => {
    result.current[1](null)
  })
  expect(localStorage.getItem(fontKey)).toBeNull()
  expect(document.documentElement.dataset.uiFont).toBeUndefined()
})

it("keeps reading controls and settings in sync without overwriting automatic mode", () => {
  document.documentElement.classList.add("dark")
  const settings = renderHook(useMushafTheme).result
  expect(settings.current.night).toBe(true)
  expect(localStorage.getItem("quran_night_mode")).toBeNull()
  act(() => {
    settings.current.setMode("light")
  })
  const reader = renderHook(useMushafTheme).result
  expect(reader.current.night).toBe(false)
  document.documentElement.classList.remove("dark")
  act(() => {
    reader.current.setMode("dark")
  })
  expect(settings.current.night).toBe(true)
  expect(localStorage.getItem("quran_night_mode")).toBe("true")
  act(() => {
    settings.current.setMode("auto")
  })
  expect(reader.current.night).toBe(false)
  expect(localStorage.getItem("quran_night_mode")).toBeNull()
})

it("preserves counter defaults and updates mounted controls", () => {
  const counter = renderHook(() => useBeadPreference("vibrationEnabled")).result
  const settings = renderHook(() => useBeadPreference("vibrationEnabled")).result
  expect(counter.current[0]).toBe(true)
  act(() => {
    settings.current[1]()
  })
  expect(counter.current[0]).toBe(false)
  const sound = renderHook(() => useBeadPreference("tmanina_tasbih_sound")).result
  expect(sound.current[0]).toBe(false)
  act(() => {
    sound.current[1]()
  })
  expect(localStorage.getItem("tmanina_tasbih_sound")).toBe("true")
})
