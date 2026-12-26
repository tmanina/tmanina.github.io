import { describe, expect, it, vi } from "vitest"
import { getEgyptClock, getEgyptDateKey, loadPrayerTimings, parsePrayerTimings } from "./prayer-timings"

const apiResponse = {
  code: 200,
  data: {
    meta: { timezone: "Africa/Cairo" },
    timings: {
      Fajr: "05:30", Sunrise: "06:56", Dhuhr: "12:41",
      Asr: "15:59", Maghrib: "18:26", Isha: "19:43",
    },
  },
}

describe("Egyptian prayer timing helpers", () => {
  it("uses Cairo's local date and clock across midnight", () => {
    const instant = new Date("2026-10-13T21:30:00Z")
    expect(getEgyptDateKey(instant)).toBe("14-10-2026")
    expect(getEgyptClock(instant)).toEqual({ hour: 0, minute: 30, second: 0 })
  })

  it("accepts valid API times and rejects missing or malformed times", () => {
    expect(parsePrayerTimings(apiResponse)?.fajr).toBe("05:30")
    expect(parsePrayerTimings({ ...apiResponse, data: { ...apiResponse.data, timings: { ...apiResponse.data.timings, Fajr: "25:99" } } })).toBeNull()
    expect(parsePrayerTimings({ ...apiResponse, data: { ...apiResponse.data, meta: { timezone: "Asia/Riyadh" } } })).toBeNull()
    expect(parsePrayerTimings({ code: 500 })).toBeNull()
  })
})

describe("Android TEST offline prayer times", () => {
  it("calculates local times by date and city when offline and keeps web failures explicit", async () => {
    const city = { latitude: 30.0444, longitude: 31.2357 }
    const signal = new AbortController().signal
    const request = vi.fn().mockRejectedValue(new Error("offline"))
    vi.stubGlobal("fetch", request)
    vi.stubGlobal("Capacitor", { getPlatform: () => "android" })
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false)
    document.documentElement.dataset.pushEnv = "testing"
    try {
      const winter = await loadPrayerTimings("26-12-2026", city, signal)
      const summer = await loadPrayerTimings("26-06-2026", city, signal)
      const east = await loadPrayerTimings("26-12-2026", { ...city, longitude: 34 }, signal)
      expect(Object.values(winter)).toEqual(Object.values(winter).sort())
      expect(winter.fajr).toMatch(/^05:[0-5]\d$/)
      expect(summer.maghrib > winter.maghrib).toBe(true)
      expect(east.dhuhr < winter.dhuhr).toBe(true)
      expect(request).not.toHaveBeenCalled()
      online.mockReturnValue(true)
      expect(await loadPrayerTimings("26-12-2026", city, signal)).toEqual(winter)
      request.mockResolvedValueOnce(Response.json(apiResponse))
      expect(await loadPrayerTimings("26-12-2026", city, signal)).toEqual(parsePrayerTimings(apiResponse))
      document.documentElement.dataset.pushEnv = "production"
      await expect(loadPrayerTimings("26-12-2026", city, signal)).rejects.toThrow("offline")
    } finally {
      delete document.documentElement.dataset.pushEnv
      online.mockRestore()
      vi.unstubAllGlobals()
    }
  })
})
