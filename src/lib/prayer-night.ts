import { getEgyptClock, getEgyptDateKey } from "@/lib/prayer-timings"

function noon(key: string) {
  const [d, m, y] = key.split("-").map(Number)
  return Date.UTC(y, m - 1, d, 12)
}
export function adjacentDay(key: string, offset: number) {
  return getEgyptDateKey(new Date(noon(key) + offset * 86400000), "UTC")
}
export function prayerInstant(key: string, clock: string, zone?: string) {
  if (clock === "--:--") return NaN
  const [h, m] = clock.split(":").map(Number)
  const guess = noon(key) + (h - 12) * 3600000 + m * 60000
  // Resolve the signed offset on the target date, including western time zones and DST.
  let instant = guess
  for (let i = 0; i < 3; i++) {
    const at = new Date(instant)
    const local = getEgyptClock(at, zone)
    const represented = noon(getEgyptDateKey(at, zone)) + (local.hour - 12) * 3600000 + local.minute * 60000
    if (represented === guess) break
    instant += guess - represented
  }
  return instant
}
export function nightTimes(evening: string, maghrib: string, fajr: string, zone?: string) {
  const start = prayerInstant(evening, maghrib, zone)
  const end = prayerInstant(adjacentDay(evening, 1), fajr, zone)
  if (!Number.isFinite(start + end)) return { middle: "--:--", third: "--:--" }
  function part(fraction: number) {
    const instant = Math.round((start + (end - start) * fraction) / 60000) * 60000
    const { hour, minute } = getEgyptClock(new Date(instant), zone)
    return [hour, minute].map((n) => String(n).padStart(2, "0")).join(":")
  }
  return { middle: part(0.5), third: part(2 / 3) }
}
export function prayerClock(value: string, language = "ar") {
  if (value === "--:--") return value
  const [h, m] = value.split(":")
  return (
    String(Number(h) % 12 || 12).padStart(2, "0") + ":" + m + " " + (language === "en" ? (Number(h) < 12 ? "AM" : "PM") : (Number(h) < 12 ? "ص" : "م"))
  )
}
