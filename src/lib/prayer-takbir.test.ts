import { describe, it, expect, beforeEach } from "vitest"
import {
  createDefaultTakbirSettings,
  getTakbirAudioUrl,
  loadTakbirSettings,
  saveTakbirSettings,
  TAKBIR_AUDIO_FAJR,
  TAKBIR_AUDIO_REGULAR,
  TAKBIR_PRAYER_META,
  TAKBIR_SETTINGS_KEY,
} from "./prayer-takbir"

describe("prayer-takbir", () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it("uses Fajr-specific Takbir + Tathweeb audio ONLY for Fajr and regular Takbir for the other 4 prayers", () => {
    expect(getTakbirAudioUrl("fajr")).toBe(TAKBIR_AUDIO_FAJR)
    expect(TAKBIR_PRAYER_META.fajr.phrase).toContain("الصلاة خير من النوم")

    for (const prayer of ["dhuhr", "asr", "maghrib", "isha"] as const) {
      expect(getTakbirAudioUrl(prayer)).toBe(TAKBIR_AUDIO_REGULAR)
      expect(TAKBIR_PRAYER_META[prayer].phrase).not.toContain("الصلاة خير من النوم")
    }
  })

  it("persists settings cleanly and recovers safely from corrupt localStorage", () => {
    const initial = loadTakbirSettings()
    expect(initial.enabled).toBe(false)
    expect(initial.prayers.fajr).toBe(true)

    const updated = {
      ...createDefaultTakbirSettings(),
      enabled: true,
      prayers: { fajr: true, dhuhr: true, asr: false, maghrib: true, isha: true },
    }
    saveTakbirSettings(updated)
    expect(loadTakbirSettings()).toMatchObject(updated)

    window.localStorage.setItem(TAKBIR_SETTINGS_KEY, "{broken")
    expect(loadTakbirSettings().enabled).toBe(false)
  })
})
