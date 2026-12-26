import { afterEach, describe, expect, it, vi } from "vitest"
import { reminderStatus, previewSilentSalawat, parseMinutes, defaults, prayerCalendar, readExtras, saveExtras, syncNativeAlarms, webExtras } from "./test-reminders"
import { createDefaultTakbirSettings } from "./prayer-takbir"
import { parseCatalog } from "@/components/test-library"

describe("TEST independent reminders", () => {
  afterEach(() => {
    localStorage.clear()
    vi.unstubAllGlobals()
    delete document.documentElement.dataset.pushEnv
  })

  it("keeps each permission opt-in separate and does not send native audio preferences to web", async () => {
    const update = vi.fn()
    document.documentElement.dataset.pushEnv = "testing"
    vi.stubGlobal("Capacitor", { getPlatform: () => "android", Plugins: { PrayerAlarms: { update } } })
    expect(readExtras()).toEqual(defaults)
    saveExtras({ ...defaults, salawat: true })
    await syncNativeAlarms()
    expect(update).toHaveBeenLastCalledWith({ salawatMinutes: 20, salawatVoice: true, salawatSilent: false, salawat: true, audible: false, night: -1, times: [] })
    saveExtras({ ...defaults, night: true, audible: true })
    await syncNativeAlarms()
    expect(update).toHaveBeenLastCalledWith({ salawatMinutes: 20, salawatVoice: true, salawatSilent: false, salawat: false, audible: true, night: 1320, times: [] })
    expect(webExtras()).toEqual({ salawat: false, night: "22:00", prayers: [] })
    saveExtras({ ...defaults, webPrayer: true })
    expect(webExtras().prayers).toHaveLength(150)
    await syncNativeAlarms()
    expect(update).toHaveBeenLastCalledWith({ salawatMinutes: 20, salawatVoice: true, salawatSilent: false, salawat: false, audible: false, night: -1, times: [] })
    document.documentElement.dataset.pushEnv = "production"
    await syncNativeAlarms()
    expect(update).toHaveBeenCalledTimes(3)
  })

  it("preserves opt-in alarm audio after reopening and tests the native salawat clip", async () => {
    const preview = vi.fn()
    const update = vi.fn()
    const status = { restored: 1798320105432, alarmMuted: false }
    document.documentElement.dataset.pushEnv = "testing"
    vi.stubGlobal("Capacitor", { getPlatform: () => "android", Plugins: {
      PrayerAlarms: { update, preview, reminderStatus: async () => status },
    } })
    saveExtras({ ...defaults, salawat: true, salawatMinutes: 5, salawatSilent: true })
    await syncNativeAlarms()
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      salawat: true, salawatSilent: true, salawatVoice: true, salawatMinutes: 5, audible: false,
    }))
    expect(await reminderStatus()).toEqual(status)
    await previewSilentSalawat()
    expect(preview).toHaveBeenCalledWith({ salawat: true })
    saveExtras({ ...readExtras(), salawatVoice: false })
    expect(readExtras().salawatSilent).toBe(false)
  })

  it("accepts exact Arabic and Latin minute values and migrates existing reminders quietly", () => {
    expect(parseMinutes("١٧")).toBe(17)
    expect(parseMinutes("7")).toBe(7)
    for (const text of ["", "-1", "٠", "1.5", "٣e٢", "7min", "1441"]) expect(parseMinutes(text)).toBeNull()
    localStorage.setItem("tmanina_test_reminders_v1", JSON.stringify({ salawat: true, night: true }))
    expect(readExtras()).toMatchObject({ salawatMinutes: 30, salawatVoice: false, salawatSilent: false, night: true })
    saveExtras({ ...defaults, salawat: true, salawatMinutes: 17, salawatSilent: true })
    expect(readExtras()).toMatchObject({ salawatMinutes: 17, salawatSilent: true })
    expect(webExtras()).toEqual({ salawat: true, night: null, prayers: [] })
  })

  it("schedules only selected prayers across Egyptian days including DST", () => {
    const opts = createDefaultTakbirSettings()
    const now = new Date("2026-12-26T00:00:00Z")
    expect(prayerCalendar("cairo", opts, 370, now)).toEqual([])
    opts.enabled = true
    opts.prayers.fajr = false
    const times = prayerCalendar("cairo", opts, 370, now)
    expect(times).toHaveLength(1480)
    expect(times.every((n, i) => n % 10 !== 0 && (!i || n > times[i - 1]))).toBe(true)
    expect(times[0]).toBe(Date.parse("2026-12-26T09:57:00Z") / 60000 * 10 + 1)
  })

  it("rejects malformed catalog updates", () => {
    expect(parseCatalog("bad")).toBeNull()
    expect(parseCatalog('{"version":1,"sections":[{"title":"a","books":[{"url":"file"}]}]}')).toBeNull()
    expect(parseCatalog('{"version":1,"sections":[{"title":"a","books":[{"title":"b","text":"c"}]}]}')?.version).toBe(1)
  })
})
