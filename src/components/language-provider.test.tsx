import { afterEach, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { languageKey } from "@/lib/languages"
import { LanguageProvider, useLanguage } from "./language-provider"
import { LanguageChoices, LanguageWelcome } from "./language-choice"

function Preferences() {
  const { language, configured, setLanguage, t } = useLanguage()
  return configured
    ? <><h1 id="language-title">{t("الإعدادات")}</h1><LanguageChoices selected={language} choose={setLanguage} /></>
    : <LanguageWelcome finish={vi.fn()} />
}

afterEach(() => {
  cleanup()
  localStorage.removeItem(languageKey)
  document.documentElement.dir = "rtl"
  document.documentElement.lang = "ar"
})

it("defaults to Arabic for an unknown language and confirms only on Continue", () => {
  localStorage.setItem(languageKey, "unknown")
  render(<LanguageProvider><Preferences /></LanguageProvider>)
  expect(screen.getByRole("button", { name: "العربية" }).getAttribute("aria-pressed")).toBe("true")
  fireEvent.click(screen.getByRole("button", { name: "English" }))
  expect(localStorage.getItem(languageKey)).toBe("unknown")
  fireEvent.click(screen.getByRole("button", { name: /Continue/ }))
  expect(localStorage.getItem(languageKey)).toBe("en")
  expect(screen.getByRole("heading").textContent).toBe("Settings")
  expect(document.documentElement.dir).toBe("ltr")
})

it("restores English and immediately applies Arabic from preferences", () => {
  localStorage.setItem(languageKey, "en")
  render(<LanguageProvider><Preferences /></LanguageProvider>)
  expect(document.documentElement.lang).toBe("en")
  expect(screen.queryByText("Continue")).toBeNull()
  fireEvent.click(screen.getByRole("button", { name: "العربية" }))
  expect(localStorage.getItem(languageKey)).toBe("ar")
  expect(document.documentElement.lang).toBe("ar")
  expect(document.documentElement.dir).toBe("rtl")
})
