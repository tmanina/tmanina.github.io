import { getEgyptClock, getEgyptDateKey } from "@/lib/prayer-timings"

function noon(key: string) {
  const [d, m, y] = key.split("-").map(Number)
  return Date.UTC(y, m - 1, d, 12)
}
export function adjacentDay(key: string, offset: number) {
  return getEgyptDateKey(new Date(noon(key) + offset * 86400000))
}
// Prayer times in Egypt are away from the clock change at midnight. Resolve
// each endpoint separately so a daylight-saving transition changes night length.
export function prayerInstant(key: string, clock: string) {
  const [h, m] = clock.split(":").map(Number)
  const guess = noon(key) + (h - 12) * 3600000 + m * 60000
  const local = getEgyptClock(new Date(guess))
  const shift = (local.hour * 60 + local.minute - h * 60 - m + 1440) % 1440
  return guess - shift * 60000
}
export function nightTimes(evening: string, maghrib: string, fajr: string) {
  const start = prayerInstant(evening, maghrib)
  const end = prayerInstant(adjacentDay(evening, 1), fajr)
  function part(fraction: number) {
    const instant = Math.round((start + (end - start) * fraction) / 60000) * 60000
    const { hour, minute } = getEgyptClock(new Date(instant))
    return [hour, minute].map((n) => String(n).padStart(2, "0")).join(":")
  }
  return { middle: part(0.5), third: part(2 / 3) }
}
export function prayerClock(value: string) {
  if (value === "--:--") return value
  const [h, m] = value.split(":")
  return (
    String(Number(h) % 12 || 12).padStart(2, "0") + ":" + m + " " + (Number(h) < 12 ? "ص" : "م")
  )
}
