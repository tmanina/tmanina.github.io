"use client"

import { useLanguage } from "@/components/language-provider"
import * as React from "react"
import { CloudSun, Compass, MapPin, MoonStar, Sun, Sunrise, Sunset } from "lucide-react"
import { usePrayerPlace } from "./use-prayer-place"
import { adjacentDay, prayerInstant } from "@/lib/prayer-night"
import { getEgyptClock, getEgyptDateKey, loadPrayerTimings } from "@/lib/prayer-timings"

import { PrayerSky, type PrayerKey } from "./prayer-sky"
import styles from "./next-prayer-widget.module.css"

interface PrayerInfo {
  name: string
  time: string
  tomorrow?: boolean
  key: PrayerKey
}

const prayerLabels: Record<PrayerKey, string> = {
  fajr: "الفجر",
  dhuhr: "الظهر",
  asr: "العصر",
  maghrib: "المغرب",
  isha: "العشاء",
}

const prayerIcons = { fajr: Sunrise, dhuhr: Sun, asr: CloudSun, maghrib: Sunset, isha: MoonStar }

function parsePrayerMinutes(time: string) {
  const [hours, minutes] = time.split(":").map(Number)
  return (hours || 0) * 60 + (minutes || 0)
}

function getNextPrayer(prayers: Record<PrayerKey, string>, now: Date, zone: string): PrayerInfo {
  const { hour, minute } = getEgyptClock(now, zone)
  const currentMinutes = hour * 60 + minute
  const ordered = Object.entries(prayers) as Array<[PrayerKey, string]>
  const next = ordered.find(([, time]) => currentMinutes < parsePrayerMinutes(time))
  if (!next) return { name: prayerLabels.fajr, key: "fajr", time: prayers.fajr, tomorrow: true }
  return { name: prayerLabels[next[0]], time: next[1], key: next[0] }
}

function getRemainingText(prayer: PrayerInfo, now: Date, zone: string, language: string) {
  if (prayer.time === "--:--") return { text: "--" }
  const day = getEgyptDateKey(now, zone)
  const due = prayerInstant(prayer.tomorrow ? adjacentDay(day, 1) : day, prayer.time, zone)
  const remaining = Math.max(0, Math.ceil((due - now.getTime()) / 60000))
  const hours = Math.floor(remaining / 60)
  const minutes = remaining % 60
  if (language === "en") return { text: (hours ? hours + "h " : "") + minutes + "m" }
  if (hours > 0) return { hours, minutes, text: `${hours} س ${minutes} د` }
  return { hours: 0, minutes, text: `${minutes} دقيقة` }
}

export function NextPrayerWidget({ onQibla }: { onQibla?: () => void }) {
  const { language, t } = useLanguage()
  const [now, setNow] = React.useState(new Date())
  const city = usePrayerPlace()
  const [prayers, setPrayers] = React.useState<Record<PrayerKey, string> | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState(false)
  const [retryToken, setRetryToken] = React.useState(0)
  const egyptDateKey = getEgyptDateKey(now, city.timeZone)

  React.useEffect(() => {
    let timer: number
    const refresh = () => {
      window.clearTimeout(timer)
      setNow(new Date())
      timer = window.setTimeout(refresh, 60000 - (Date.now() % 60000))
    }
    refresh()
    document.addEventListener("visibilitychange", refresh)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener("visibilitychange", refresh)
    }
  }, [])

  React.useEffect(() => {
    const controller = new AbortController()

    setPrayers(null)
    setError(false)
    setLoading(true)

    const loadTimings = async () => {
      try {
        const timings = await loadPrayerTimings(egyptDateKey, city, controller.signal)

        if (!controller.signal.aborted) {
          setPrayers({
            fajr: timings.fajr,
            dhuhr: timings.dhuhr,
            asr: timings.asr,
            maghrib: timings.maghrib,
            isha: timings.isha,
          })
        }
      } catch {
        if (!controller.signal.aborted) setError(true)
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadTimings()
    return () => controller.abort()
  }, [city, egyptDateKey, retryToken])

  const unavailablePrayers: Record<PrayerKey, string> = {
    fajr: "--:--",
    dhuhr: "--:--",
    asr: "--:--",
    maghrib: "--:--",
    isha: "--:--",
  }
  const nextPrayer: PrayerInfo = prayers
    ? getNextPrayer(prayers, now, city.timeZone)
    : { name: "غير متاح", time: "--:--", key: "fajr" as PrayerKey }
  const NextIcon = prayerIcons[nextPrayer.key]
  // The strip always shows today's timetable. Only the hero advances to tomorrow.
  const tomorrow = nextPrayer.tomorrow ? adjacentDay(egyptDateKey, 1) : null
  const [dawn, setDawn] = React.useState<{ day: string; place: typeof city; time: string }>()
  React.useEffect(() => {
    if (!tomorrow) return
    const controller = new AbortController()
    loadPrayerTimings(tomorrow, city, controller.signal)
      .then((times) => {
        if (!controller.signal.aborted) setDawn({ day: tomorrow, place: city, time: times.fajr })
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true)
      })
    return () => controller.abort()
  }, [tomorrow, city, retryToken])

  if (tomorrow) nextPrayer.time = dawn?.day === tomorrow && dawn.place === city ? dawn.time : "--:--"
  const ready = nextPrayer.time !== "--:--"
  const remaining = getRemainingText(nextPrayer, now, city.timeZone, language)
  const allPrayers = Object.entries(prayers || unavailablePrayers) as Array<[PrayerKey, string]>

  return (
    <section
      className={styles.card}
      aria-label={t("مواقيت اليوم")}
      data-prayer={prayers ? nextPrayer.key : undefined}
    >
      <div className={styles.hero}>
        <div className={styles.sky}>{prayers && <PrayerSky prayer={nextPrayer.key} />}</div>
        <div className={styles.next}>
          {prayers && (
            <span className={styles.symbol}>
              <NextIcon size={25} strokeWidth={1.8} aria-hidden="true" />
            </span>
          )}
          <div>
            <h3>
              {t("الصلاة القادمة")}
              {tomorrow && <> {t("· غدًا")}</>}
            </h3>
            <p>{loading ? "…" : t(nextPrayer.name)}</p>
          </div>
        </div>
        <div className={styles.time}>
          <bdi dir="ltr">{nextPrayer.time}</bdi>
          <span className={styles.countdown}>
            {ready
              ? language === "ar"
                ? `بعد ${remaining.text}`
                : `In ${remaining.text}`
              : error || (prayers && !tomorrow)
                ? t("المواقيت غير متاحة")
                : t("جاري التحديث...")}
          </span>
        </div>
      </div>
      <div className={styles.bar}>
        <span>
          <MapPin size={16} aria-hidden="true" />
          <bdi>{t(city.label)}</bdi>
        </span>
        {onQibla && (
          <button type="button" onClick={onQibla}>
            <Compass size={18} aria-hidden="true" />
            {t("اتجاه القبلة")}
          </button>
        )}
      </div>
      {error && (
        <button className={styles.retry} type="button" onClick={() => setRetryToken((token) => token + 1)}>
          {t("إعادة المحاولة")}
        </button>
      )}
      {tomorrow && <h4 className={styles.today}>{t("مواقيت اليوم")}</h4>}
      <div className={styles.row}>
        {allPrayers.map(([key, time]) => {
          const Icon = prayerIcons[key]
          return (
            <div key={key} aria-current={ready && !tomorrow && key === nextPrayer.key ? "time" : undefined}>
              <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
              <span>{t(prayerLabels[key])}</span>
              <bdi dir="ltr">{time}</bdi>
            </div>
          )
        })}
      </div>
    </section>
  )
}
