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

const egyptDateFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Cairo",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
})

const egyptTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Cairo",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
})

function dateParts(formatter: Intl.DateTimeFormat, date: Date) {
  return Object.fromEntries(formatter.formatToParts(date).map(({ type, value }) => [type, value]))
}

export function getEgyptDateKey(date: Date) {
  const { day, month, year } = dateParts(egyptDateFormatter, date)
  return `${day}-${month}-${year}`
}

export function getEgyptClock(date: Date) {
  const { hour, minute, second } = dateParts(egyptTimeFormatter, date)
  return { hour: Number(hour), minute: Number(minute), second: Number(second) }
}

export function getPrayerTimingsUrl(dateKey: string, location: { latitude: number; longitude: number }) {
  return `https://api.aladhan.com/v1/timings/${dateKey}?latitude=${location.latitude}&longitude=${location.longitude}&method=5`
}

export function parsePrayerTimings(response: unknown): PrayerTimings | null {
  if (!response || typeof response !== "object") return null
  const payload = response as { code?: unknown; data?: { timings?: Record<string, unknown>; meta?: { timezone?: unknown } } }
  if (payload.code !== 200 || payload.data?.meta?.timezone !== "Africa/Cairo" || !payload.data.timings) return null

  const timings = payload.data.timings
  const keys = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"] as const
  if (!keys.every((key) => typeof timings[key] === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(timings[key] as string))) {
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
  location: { latitude: number; longitude: number },
  signal: AbortSignal
): Promise<PrayerTimings> {
  const localFallback = isAndroidTest() || (typeof document !== "undefined" && document.documentElement.dataset.pushEnv === "testing")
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

export function calculatePrayerTimings(dateKey: string, location: { latitude: number; longitude: number }): PrayerTimings {
  // Adhan reads local calendar fields. Use the Cairo calendar day even when travelling.
  const [day, month, year] = dateKey.split("-").map(Number)
  const times = new PrayerTimes(
    new Coordinates(location.latitude, location.longitude),
    new Date(year, month - 1, day, 12),
    CalculationMethod.Egyptian()
  )
  function format(date: Date) {
    const { hour, minute } = dateParts(egyptTimeFormatter, date)
    return hour + ":" + minute
  }
  return {
    fajr: format(times.fajr), sunrise: format(times.sunrise), dhuhr: format(times.dhuhr),
    asr: format(times.asr), maghrib: format(times.maghrib), isha: format(times.isha),
  }
}
