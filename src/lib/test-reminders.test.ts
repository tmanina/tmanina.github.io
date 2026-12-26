import { afterEach, describe, expect, it, vi } from "vitest"
import { defaults, prayerCalendar, readExtras, saveExtras, syncNativeAlarms, webExtras } from "./test-reminders"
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
    expect(update).toHaveBeenLastCalledWith({ salawat: true, audible: false, night: -1, times: [] })
    saveExtras({ ...defaults, night: true, audible: true })
    await syncNativeAlarms()
    expect(update).toHaveBeenLastCalledWith({ salawat: false, audible: true, night: 1320, times: [] })
    expect(webExtras()).toEqual({ salawat: false, night: "22:00", prayers: [] })
    saveExtras({ ...defaults, webPrayer: true })
    expect(webExtras().prayers).toHaveLength(150)
    await syncNativeAlarms()
    expect(update).toHaveBeenLastCalledWith({ salawat: false, audible: false, night: -1, times: [] })
    document.documentElement.dataset.pushEnv = "production"
    await syncNativeAlarms()
    expect(update).toHaveBeenCalledTimes(3)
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
