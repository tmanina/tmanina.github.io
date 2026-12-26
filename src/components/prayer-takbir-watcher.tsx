"use client"

import * as React from "react"
import { Volume2, X } from "lucide-react"
import { hasNativeAlarms, listenForPrayer, syncNativeAlarms } from "@/lib/test-reminders"
import { listenForDailyNotice } from "@/lib/android-test"
import { FloatingToast } from "@/components/floating-toast"
import { egyptCities, type City } from "@/lib/egypt-prayer-cities"
import {
  getEgyptClock,
  getEgyptDateKey,
  loadPrayerTimings,
  type PrayerTimings,
} from "@/lib/prayer-timings"
import {
  loadTakbirSettings,
  playTakbirAudio,
  saveTakbirSettings,
  stopTakbirAudio,
  TAKBIR_EVENT,
  TAKBIR_PRAYER_META,
  TAKBIR_PRAYER_ORDER,
  type TakbirPrayerKey,
  type TakbirSettings,
} from "@/lib/prayer-takbir"

const PRAYER_CITY_STORAGE_KEY = "selectedPrayerCity"

function readSelectedCity(): City {
  if (typeof window === "undefined") return "cairo"
  try {
    const raw = window.localStorage.getItem(PRAYER_CITY_STORAGE_KEY)
    if (raw && Object.prototype.hasOwnProperty.call(egyptCities, raw)) {
      return raw as City
    }
  } catch {
    // ignore
  }
  return "cairo"
}

export function PrayerTakbirWatcher() {
  const [settings, setSettings] = React.useState<TakbirSettings>(() => loadTakbirSettings())
  const [city, setCity] = React.useState<City>(() => readSelectedCity())
  const [schedule, setSchedule] = React.useState<{ day: string; city: City; times: PrayerTimings } | null>(null)
  const [day, setDay] = React.useState(() => getEgyptDateKey(new Date()))
  const [activeAlert, setActiveAlert] = React.useState<{
    prayerName: string
    cityName: string
    phrase: string
    audioBlocked: boolean
  } | null>(null)
  const [banner, setBanner] = React.useState("")
  React.useEffect(() => listenForPrayer(setBanner), [])
  React.useEffect(() => listenForDailyNotice(setBanner), [])
  const [alarmError, setAlarmError] = React.useState(false)
  const dismissTimer = React.useRef<number | undefined>(undefined)

  // Sync settings and selected governorate across components/tabs
  React.useEffect(() => {
    const syncAll = () => {
      setSettings(loadTakbirSettings())
      setCity(readSelectedCity())
    }
    window.addEventListener(TAKBIR_EVENT, syncAll)
    window.addEventListener("tmanina-city-updated", syncAll)
    window.addEventListener("storage", syncAll)
    return () => {
      window.removeEventListener(TAKBIR_EVENT, syncAll)
      window.removeEventListener("tmanina-city-updated", syncAll)
      window.removeEventListener("storage", syncAll)
      window.clearTimeout(dismissTimer.current)
    }
  }, [])

  React.useEffect(() => {
    if (!hasNativeAlarms()) return
    const refresh = () => {
      if (document.hidden) return
      void syncNativeAlarms().catch(() => setAlarmError(true))
    }
    refresh()
    document.addEventListener("visibilitychange", refresh)
    return () => document.removeEventListener("visibilitychange", refresh)
  }, [city, settings, day])

  // Fetch timings for the chosen Egyptian governorate only while Takbir alerts are enabled
  React.useEffect(() => {
    setSchedule(null)
    if (!settings.enabled) return
    const controller = new AbortController()
    loadPrayerTimings(day, egyptCities[city], controller.signal)
      .then(times => {
        if (controller.signal.aborted) return
        if (hasNativeAlarms()) void syncNativeAlarms(times).catch(() => setAlarmError(true))
        else setSchedule({ day, city, times })
      })
      .catch(() => {})
    return () => controller.abort()
  }, [settings.enabled, city, day])

  // Check every 15 seconds if a prayer time for the selected governorate just entered
  React.useEffect(() => {
    if (!settings.enabled) return

    const checkNow = async () => {
      const now = new Date()
      const dateKey = getEgyptDateKey(now)
      if (dateKey !== day) {
        setDay(dateKey)
        return
      }
      if (schedule?.day !== day || schedule.city !== city) return
      const timings = schedule.times
      const clock = getEgyptClock(now)
      const currentHHMM = `${String(clock.hour).padStart(2, "0")}:${String(clock.minute).padStart(2, "0")}`
      const latestSettings = loadTakbirSettings()
      if (!latestSettings.enabled) return

      for (const key of TAKBIR_PRAYER_ORDER) {
        if (!latestSettings.prayers[key]) continue
        if (timings[key] !== currentHHMM) continue
        const playToken = `${dateKey}:${key}`
        if (latestSettings.lastPlayedKey === playToken) continue

        // Mark played immediately to prevent duplicate playback
        const updated: TakbirSettings = { ...latestSettings, lastPlayedKey: playToken }
        saveTakbirSettings(updated)
        setSettings(updated)

        const meta = TAKBIR_PRAYER_META[key]
        const cityName = egyptCities[city].name
        const started = await playTakbirAudio(key === "fajr" ? "fajr" : "regular")

        setActiveAlert({
          prayerName: meta.name,
          cityName,
          phrase: meta.phrase,
          audioBlocked: !started,
        })
        window.clearTimeout(dismissTimer.current)
        const testing = document.documentElement.dataset.pushEnv === "testing"
        dismissTimer.current = window.setTimeout(() => setActiveAlert(null), testing ? 2000 : 22_000)

        // Also show system notification if user granted permission
        if (!testing && typeof Notification !== "undefined" && Notification.permission === "granted") {
          try {
            const title = `حان الآن موعد صلاة ${meta.name} (${cityName})`
            if ("serviceWorker" in navigator) {
              const reg = await navigator.serviceWorker.ready.catch(() => null)
              if (reg?.showNotification) {
                await reg.showNotification(title, {
                  body: meta.phrase,
                  icon: "/icon-192x192.png",
                  badge: "/icon-192x192.png",
                  tag: `tmanina-prayer-${key}`,
                })
                return
              }
            }
            new Notification(title, {
              body: meta.phrase,
              icon: "/icon-192x192.png",
              badge: "/icon-192x192.png",
              tag: `tmanina-prayer-${key}`,
            })
          } catch {
            // ignore notification errors
          }
        }
        return
      }
    }

    void checkNow()
    const timer = window.setInterval(() => { void checkNow() }, 15_000)
    return () => window.clearInterval(timer)
  }, [settings.enabled, schedule, city, day])

  const detail = () => "طمأنينة · " + new Date().toLocaleTimeString("ar-EG", { hour: "numeric", minute: "2-digit" })
  if (banner) return <FloatingToast key={banner} reminderDetail={detail()} isVisible autoCloseMs={2000} message={banner} onClose={() => setBanner("")} />
  if (alarmError) return <FloatingToast isVisible variant="warning" message="تعذرت جدولة التنبيهات المحلية. راجع إعدادات المواقيت." onClose={() => setAlarmError(false)} />
  if (!activeAlert) return null
  if (document.documentElement.dataset.pushEnv === "testing") {
    return <FloatingToast isVisible autoCloseMs={2000} variant="info"
      message={`حان وقت صلاة ${activeAlert.prayerName}`} reminderDetail={`${detail()} · ${activeAlert.cityName}`}
      onClose={() => setActiveAlert(null)}
      action={activeAlert.audioBlocked ? { label: "تشغيل", onClick: () => {
        void playTakbirAudio(activeAlert.prayerName === "الفجر" ? "fajr" : "regular")
      } } : undefined} />
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 left-1/2 z-[10002] w-[calc(100%-24px)] max-w-md -translate-x-1/2 overflow-hidden rounded-2xl border border-[var(--ornament)]/60 bg-gradient-to-bl from-[#284a69] via-[#365f84] to-[#4879a5] p-4 text-white shadow-2xl dark:border-[#dcc18a]/40 dark:from-[#16130b] dark:via-[#261f11] dark:to-[#3f3218]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-[var(--ornament)]">
            <Volume2 size={20} className="animate-pulse" aria-hidden="true" />
          </div>
          <div>
            <div className="text-sm font-extrabold">
              حان الآن موعد صلاة {activeAlert.prayerName} — {activeAlert.cityName}
            </div>
            <div
              className="mt-1 text-base font-bold text-[var(--ornament)]"
              style={{ fontFamily: "HafsPreview, 'Amiri', serif" }}
            >
              {activeAlert.phrase}
            </div>
            {activeAlert.audioBlocked && (
              <button
                type="button"
                onClick={() => {
                  const isFajr = activeAlert.prayerName === "الفجر"
                  void playTakbirAudio(isFajr ? "fajr" : "regular")
                  setActiveAlert(prev => (prev ? { ...prev, audioBlocked: false } : null))
                }}
                className="mt-2 rounded-lg bg-white px-3 py-1 text-xs font-extrabold text-[#224361] dark:bg-[#e5c583] dark:text-[#171206]"
              >
                تشغيل صوت التكبير
              </button>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            stopTakbirAudio()
            setActiveAlert(null)
          }}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
          aria-label="إيقاف وإغلاق"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  )
}
