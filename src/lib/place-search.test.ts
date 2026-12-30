import { afterEach, expect, it, vi } from "vitest"
import { localPlaces, nearestPlace, onlinePlaces } from "./place-search"
import { getEgyptDateKey, loadPrayerTimings } from "./prayer-timings"
import { prayerInstant } from "./prayer-night"
import { loadInitialQiblaLocation, saveQiblaLocation } from "./qibla"
import { prayerCalendar } from "./test-reminders"
import { createDefaultTakbirSettings } from "./prayer-takbir"

afterEach(() => {
  localStorage.clear()
  vi.unstubAllGlobals()
})

it("keeps GPS coordinates local and reuses them for prayers and alarms", async () => {
  const fetch = vi.fn()
  vi.stubGlobal("fetch", fetch)
  localStorage.setItem("selectedPrayerCity", "sohag")
  expect(loadInitialQiblaLocation().cityKey).toBe("sohag")
  const place = await nearestPlace(52.52013, 13.40521, 45)
  saveQiblaLocation(place)
  expect(loadInitialQiblaLocation()).toMatchObject({
    timeZone: "Europe/Berlin",
    latitude: 52.52013,
    longitude: 13.40521,
    countryCode: "DE",
  })
  const times = await loadPrayerTimings("10-01-2026", place, new AbortController().signal)
  const settings = createDefaultTakbirSettings()
  settings.enabled = true
  settings.prayers.fajr = true
  const alarms = prayerCalendar(place, settings, 1, new Date("2026-01-10T00:10Z"))
  expect(Math.floor(alarms[0] / 10) * 60000).toBe(prayerInstant("10-01-2026", times.fajr, place.timeZone))
  expect(fetch).not.toHaveBeenCalled()
})
it("handles international date boundaries and fractional time zones", () => {
  expect(getEgyptDateKey(new Date("2026-01-01T02:00Z"), "America/New_York")).toBe("31-12-2025")
  expect(prayerInstant("15-07-2026", "23:10", "America/New_York")).toBe(Date.parse("2026-07-16T03:10Z"))
  expect(prayerInstant("15-07-2026", "05:15", "Asia/Kathmandu")).toBe(Date.parse("2026-07-14T23:30Z"))
})
it("finds international cities in Arabic and Latin script", async () => {
  expect((await localPlaces("لندن"))[0].countryCode).toBe("GB")
  expect((await localPlaces("طوكيو"))[0].countryCode).toBe("JP")
  expect((await localPlaces("برلين"))[0].countryCode).toBe("DE")
  expect((await localPlaces("new york"))[0].countryCode).toBe("US")
})
it("drops invalid search results", async () => {
  const city = {
    latitude: 48.8,
    longitude: 2.35,
    name: "Paris",
    timezone: "Europe/Paris",
    country_code: "FR",
  }
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({
      ok: true,
      json: async () => ({ results: [city, { ...city, latitude: 200 }, { ...city, timezone: "Invalid" }] }),
    })),
  )
  expect(await onlinePlaces("Paris", new AbortController().signal)).toHaveLength(1)
})
