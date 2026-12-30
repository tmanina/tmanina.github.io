import { homeWidgets } from "@/lib/home-widgets"
import { Coordinates, PrayerTimes } from "adhan"
import { isAndroidTest } from "@/lib/android-test"
import { loadInitialQiblaLocation, resolvePlace, type PrayerCity } from "@/lib/qibla"
import { prayerMethod, getEgyptClock, getEgyptDateKey, type PrayerTimings } from "@/lib/prayer-timings"
import { createDefaultTakbirSettings, loadTakbirSettings, TAKBIR_PRAYER_ORDER, type TakbirSettings } from "@/lib/prayer-takbir"

export type SalawatOptions = { salawatMinutes: number; salawatVoice: boolean; salawatSilent: boolean }
export function parseMinutes(text: string): number | null {
  const value = text.trim().replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 1632))
  return /^[0-9]{1,4}$/.test(value) && Number(value) >= 1 && Number(value) <= 1440 ? Number(value) : null
}
export type ExtraReminders = SalawatOptions & { audible: boolean; salawat: boolean; night: boolean; time: string; webPrayer: boolean }
export const defaults: ExtraReminders = { salawatMinutes: 20, salawatVoice: true, salawatSilent: false, audible: false, salawat: false, night: false, time: "22:00", webPrayer: false }
const key = "tmanina_test_reminders_v1"

export function readExtras(): ExtraReminders {
  try {
    const data = JSON.parse(window.localStorage.getItem(key) || "{}")
    return {
      salawatMinutes: (typeof data.salawatMinutes === "number" && parseMinutes(String(data.salawatMinutes))) || (data.salawat === true ? 30 : 20),
      salawatVoice: typeof data.salawatVoice === "boolean" ? data.salawatVoice : data.salawat !== true,
      salawatSilent: data.salawatSilent === true && data.salawatVoice === true,
      audible: data.audible === true, salawat: data.salawat === true, night: data.night === true, webPrayer: data.webPrayer === true,
      time: typeof data.time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(data.time) ? data.time : defaults.time,
    }
  } catch { return defaults }
}

export function saveExtras(value: ExtraReminders) {
  window.localStorage.setItem(key, JSON.stringify(value))
}

export const selectedPrayerCity = loadInitialQiblaLocation

// Each entry is an absolute UTC minute followed by the prayer index. No coordinates leave the device.
export function prayerCalendar(city: PrayerCity, settings: TakbirSettings, days: number, now: Date, today?: PrayerTimings) {
  const entries: number[] = []
  if (!settings.enabled || !TAKBIR_PRAYER_ORDER.some(k => settings.prayers[k])) return entries
  const place = resolvePlace(city)
  const [day, month, year] = getEgyptDateKey(now, place.timeZone).split("-").map(Number)
  const { latitude, longitude } = place
  const coords = new Coordinates(latitude, longitude)
  const params = prayerMethod(place.countryCode)
  for (let i = 0; i < days; i++) {
    const times = new PrayerTimes(coords, new Date(year, month - 1, day + i, 12), params)
    TAKBIR_PRAYER_ORDER.forEach((name, index) => {
      if (!settings.prayers[name]) return
      let minute = Math.floor(times[name].getTime() / 60000)
      if (!Number.isFinite(minute)) return
      if (i === 0 && today && today[name] !== "--:--") {
        const clock = getEgyptClock(times[name], place.timeZone)
        const [hour, min] = today[name].split(":").map(Number)
        minute += (hour - clock.hour) * 60 + min - clock.minute
      }
      entries.push(minute * 10 + index)
    })
  }
  return entries.sort((a, b) => a - b)
}

export function webExtras() {
  const { salawat, night, time, webPrayer } = readExtras()
  return { salawat, night: night ? time : null,
    prayers: webPrayer ? prayerCalendar(selectedPrayerCity(), { ...createDefaultTakbirSettings(), enabled: true }, 30, new Date()) : [] }
}

type Bridge = {
  PrayerAlarms: {
    addListener(event: "prayerDue", listener: (data: { title: string }) => void): { remove(): void } | Promise<{ remove(): void }>
    openReminderSettings(): Promise<void>
    reminderStatus?(): Promise<{ restored: number; byRecovery: boolean; alarmMuted: boolean; restricted: boolean; optimized?: boolean; nextAlarm?: number; nextName?: string }>
    preview(data: { fajr: boolean } | { salawat: true }): Promise<void>
    update(data: SalawatOptions & { audible: boolean; times: number[]; salawat: boolean; night: number }): Promise<void>
  }
  LocalNotifications: {
    checkExactNotificationSetting(): Promise<{ exact_alarm: string }>
    changeExactNotificationSetting(): Promise<{ exact_alarm: string }>
  }
}

function bridge() {
  return (window as Window & { Capacitor?: { Plugins: Bridge } }).Capacitor?.Plugins
}

export function hasNativeAlarms() {
  return isAndroidTest() && Boolean(bridge()?.PrayerAlarms?.update)
}

export async function exactAllowed(request = false) {
  const plugin = bridge()!.LocalNotifications
  const state = await (request ? plugin.changeExactNotificationSetting() : plugin.checkExactNotificationSetting())
  return state.exact_alarm === "granted"
}

let current: { key: string; timings: PrayerTimings } | undefined
export async function syncNativeAlarms(today?: PrayerTimings) {
  if (!hasNativeAlarms()) return
  const city = selectedPrayerCity()
  const now = new Date()
  const dayKey = [city.latitude,city.longitude,city.countryCode,city.timeZone,getEgyptDateKey(now,city.timeZone)].join("/")
  if (today) current = { key: dayKey, timings: today }
  const { audible, salawat, night, time, salawatMinutes, salawatVoice, salawatSilent } = readExtras()
  const [hour, minute] = time.split(":").map(Number)
  const widgets = homeWidgets()
  if (widgets) {
    const times = prayerCalendar(city, { ...createDefaultTakbirSettings(), enabled: true }, 370, now, current?.key === dayKey ? current.timings : undefined)
    void widgets.schedule({ times, zone: city.timeZone, city: city.label }).catch(() => {})
  }
  await bridge()!.PrayerAlarms.update({
    audible, salawat, salawatMinutes, salawatVoice, salawatSilent, night: night ? hour * 60 + minute : -1,
    times: prayerCalendar(city, loadTakbirSettings(), 370, now, current?.key === dayKey ? current.timings : undefined),
  })
}


export async function reminderStatus() {
  if (hasNativeAlarms()) return bridge()?.PrayerAlarms.reminderStatus?.()
}

export async function openReminderSettings() {
  return bridge()!.PrayerAlarms.openReminderSettings()
}

export async function previewSilentSalawat() {
  return bridge()!.PrayerAlarms.preview({ salawat: true })
}

export function previewTakbir(fajr: boolean) {
  return bridge()!.PrayerAlarms.preview({ fajr })
}

export function listenForPrayer(show: (title: string) => void) {
  if (!hasNativeAlarms()) return
  const handle = bridge()?.PrayerAlarms.addListener?.("prayerDue", ({ title }) => show(title))
  return () => { if (handle) void Promise.resolve(handle).then(listener => listener.remove()) }
}
