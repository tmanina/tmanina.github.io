import { CalculationMethod, Coordinates, PrayerTimes } from "adhan"
import { isAndroidTest } from "@/lib/android-test"

export interface PrayerTimings {
  fajr: string
  sunrise: string
  dhuhr: string
  asr: string
  maghrib: string
  isha: string
}

type CoordinatesWithZone = {
  latitude: number
  longitude: number
  timeZone?: string
  countryCode?: string
  cityKey?: string
}
const formatters = new Map<string, Intl.DateTimeFormat>()
function parts(date: Date, timeZone = "Africa/Cairo") {
  let f = formatters.get(timeZone)
  if (!f) {
    f = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    })
    formatters.set(timeZone, f)
  }
  return Object.fromEntries(f.formatToParts(date).map(({ type, value }) => [type, value]))
}

export function getEgyptDateKey(date: Date, zone?: string) {
  const { day, month, year } = parts(date, zone)
  return day + "-" + month + "-" + year
}

export function getEgyptClock(date: Date, zone?: string) {
  const { hour, minute, second } = parts(date, zone)
  return { hour: +hour, minute: +minute, second: +second }
}

export function prayerMethod(country = "EG") {
  switch (country) {
    case "EG":
      return CalculationMethod.Egyptian()
    case "SA":
      return CalculationMethod.UmmAlQura()
    case "US":
    case "CA":
      return CalculationMethod.NorthAmerica()
    case "AE":
      return CalculationMethod.Dubai()
    case "TR":
      return CalculationMethod.Turkey()
    case "KW":
      return CalculationMethod.Kuwait()
    case "QA":
      return CalculationMethod.Qatar()
    case "IN":
    case "PK":
    case "BD":
      return CalculationMethod.Karachi()
    case "SG":
    case "MY":
      return CalculationMethod.Singapore()
    default:
      return CalculationMethod.MuslimWorldLeague()
  }
}

export function getPrayerTimingsUrl(dateKey: string, location: CoordinatesWithZone) {
  return `https://api.aladhan.com/v1/timings/${dateKey}?latitude=${location.latitude}&longitude=${location.longitude}&method=5`
}

export function parsePrayerTimings(response: unknown): PrayerTimings | null {
  if (!response || typeof response !== "object") return null
  const payload = response as {
    code?: unknown
    data?: { timings?: Record<string, unknown>; meta?: { timezone?: unknown } }
  }
  if (payload.code !== 200 || payload.data?.meta?.timezone !== "Africa/Cairo" || !payload.data.timings)
    return null

  const timings = payload.data.timings
  const keys = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"] as const
  if (
    !keys.every(
      (key) => typeof timings[key] === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(timings[key] as string),
    )
  ) {
    return null
  }

  return {
    fajr: timings.Fajr as string,
    sunrise: timings.Sunrise as string,
    dhuhr: timings.Dhuhr as string,
    asr: timings.Asr as string,
    maghrib: timings.Maghrib as string,
    isha: timings.Isha as string,
  }
}

export async function loadPrayerTimings(
  dateKey: string,
  location: CoordinatesWithZone,
  signal: AbortSignal,
): Promise<PrayerTimings> {
  // Only send public Egyptian preset coordinates to the existing API.
  if (location.timeZone && !location.cityKey) return calculatePrayerTimings(dateKey, location)
  const localFallback =
    isAndroidTest() ||
    (typeof document !== "undefined" && document.documentElement.dataset.pushEnv === "testing")
  if (!localFallback || navigator.onLine !== false) {
    try {
      const response = await fetch(getPrayerTimingsUrl(dateKey, location), { signal })
      const timings = response.ok ? parsePrayerTimings(await response.json()) : null
      if (!timings) throw new Error("Invalid prayer timings")
      return timings
    } catch (error) {
      if (!localFallback || signal.aborted) throw error
    }
  }

  return calculatePrayerTimings(dateKey, location)
}

export function calculatePrayerTimings(dateKey: string, location: CoordinatesWithZone): PrayerTimings {
  // Adhan receives the civil day of the selected place.
  const [day, month, year] = dateKey.split("-").map(Number)
  const times = new PrayerTimes(
    new Coordinates(location.latitude, location.longitude),
    new Date(year, month - 1, day, 12),
    prayerMethod(location.countryCode),
  )
  function format(date: Date) {
    if (!Number.isFinite(date.getTime())) return "--:--"
    const { hour, minute } = parts(date, location.timeZone)
    return hour + ":" + minute
  }
  return {
    fajr: format(times.fajr),
    sunrise: format(times.sunrise),
    dhuhr: format(times.dhuhr),
    asr: format(times.asr),
    maghrib: format(times.maghrib),
    isha: format(times.isha),
  }
}
