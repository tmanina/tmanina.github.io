import { useEffect, useState } from "react"
import { resolvePlace, type PrayerCity } from "@/lib/qibla"
import { civil, parts, type Row } from "./dates"
type RemoteDay = {
  timings: Record<string, string>
  meta: { timezone: string; latitude: number; longitude: number; method: { id: number } }
  date: { gregorian: { date: string }; hijri: { date: string; method: string } }
}
const keys = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"]
const stamp = (n: number, hijri: boolean) => {
  const { d, m, y } = parts(n, hijri)
  return [String(d).padStart(2, "0"), String(m).padStart(2, "0"), y].join("-")
}
export function checkedTimes(data: unknown, n: number, city: PrayerCity) {
  const r = data as RemoteDay
  const loc = resolvePlace(city)
  if (
    r?.meta?.timezone !== "Africa/Cairo" ||
    r.meta.method?.id !== 5 ||
    r.meta.latitude !== loc.latitude ||
    r.meta.longitude !== loc.longitude ||
    r.date?.gregorian?.date !== stamp(n, false) ||
    r.date?.hijri?.method !== "UAQ"
  )
    throw Error("Unexpected calendar")
  const times = keys.map((k) => r.timings?.[k]?.split(" ")[0])
  if (times.some((v, i) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(v) || (i > 0 && v <= times[i - 1])))
    throw Error("Invalid timings")
  return { times, match: r.date.hijri.date === stamp(n, true) }
}
async function fetchMonth(key: string, city: PrayerCity, signal: AbortSignal) {
  const { latitude, longitude } = resolvePlace(city)
  const r = await fetch(
    "https://api.aladhan.com/v1/calendar/" +
      key +
      "?latitude=" +
      latitude +
      "&longitude=" +
      longitude +
      "&method=5&calendarMethod=UAQ",
    { signal },
  )
  if (!r.ok) throw Error("Calendar unavailable")
  const data = await r.json()
  if (data?.code !== 200 || !Array.isArray(data.data)) throw Error("Invalid calendar")
  return data.data as unknown[]
}
export function useCalendarSource(first: number, last: number, city: PrayerCity) {
  const id = [first, last, JSON.stringify(city)].join("/")
  const [result, setResult] = useState<{
    id: string
    times?: Map<number, string[]>
    match?: boolean
  }>()
  useEffect(() => {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 10000)
    async function load() {
      if (!resolvePlace(city).cityKey || !navigator.onLine) throw Error("offline")
      const values = new Map<number, string[]>()
      let match = true
      for (let n = first; n <= last; ) {
        const { y, m } = parts(n, false)
        const records = await fetchMonth(y + "/" + m, city, controller.signal)
        const end = Math.min(last, civil(y, m + 1, 1) - 1)
        for (; n <= end; n++) {
          const checked = checkedTimes(records[parts(n, false).d - 1], n, city)
          values.set(n, checked.times)
          match = match && checked.match
        }
      }
      return { id, times: values, match }
    }
    let disposed = false
    load()
      .then((r) => {
        if (!disposed) setResult(r)
      })
      .catch(() => {
        if (!disposed) setResult({ id })
      })
      .finally(() => clearTimeout(timeout))
    return () => {
      disposed = true
      controller.abort()
      clearTimeout(timeout)
    }
  }, [id, city, first, last])
  const current = result?.id === id ? result : undefined
  return {
    remote: !!current?.times,
    loading: !current,
    description: !resolvePlace(city).cityKey ? "حساب محلي حسب الموقع · تقويم أم القرى" : !current
      ? "حساب محلي · جارٍ التحقق من AlAdhan"
      : !current.times
        ? "حساب محلي · تعذّر الاتصال أو التحقق من البيانات"
        : current.match
          ? "مواقيت AlAdhan · التاريخ مطابق لأم القرى"
          : "مواقيت AlAdhan · يوجد فرق في التاريخ، المعروض تقويم أم القرى المحلي",
    apply: (r: Row) => ({ ...r, times: current?.times?.get(r.n) ?? r.times }),
  }
}
