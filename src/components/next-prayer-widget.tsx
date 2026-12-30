"use client"

import { useLanguage } from "@/components/language-provider"
import * as React from "react"
import { CloudSun, Compass, MapPin, MoonStar, Sun, Sunrise, Sunset } from "lucide-react"
import { usePrayerPlace } from "./use-prayer-place"
import { adjacentDay, prayerInstant } from "@/lib/prayer-night"
import { calculatePrayerTimings, getEgyptClock, getEgyptDateKey, loadPrayerTimings } from "@/lib/prayer-timings"

type PrayerKey = "fajr" | "dhuhr" | "asr" | "maghrib" | "isha"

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
  const { hour, minute } = getEgyptClock(now,zone)
  const currentMinutes = hour * 60 + minute
  const ordered = Object.entries(prayers) as Array<[PrayerKey, string]>
  const next = ordered.find(([, time]) => currentMinutes < parsePrayerMinutes(time))
  if (!next) return {name: prayerLabels.fajr, key: "fajr", time: prayers.fajr, tomorrow: true}
  return { name: prayerLabels[next[0]], time: next[1], key: next[0] }
}

function getRemainingText(prayer: PrayerInfo, now: Date, zone: string, language: string) {
  if (prayer.time === "--:--") return {text:"--"}
  const day = getEgyptDateKey(now,zone)
  const due = prayerInstant(prayer.tomorrow ? adjacentDay(day,1) : day, prayer.time,zone)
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
  const egyptDateKey = getEgyptDateKey(now,city.timeZone)

  React.useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30000)
    return () => window.clearInterval(timer)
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
    fajr: "--:--", dhuhr: "--:--", asr: "--:--", maghrib: "--:--", isha: "--:--",
  }
  const nextPrayer: PrayerInfo = prayers ? getNextPrayer(prayers, now,city.timeZone) : { name: "غير متاح", time: "--:--", key: "fajr" as PrayerKey }
  const NextIcon = prayerIcons[nextPrayer.key]
  if (nextPrayer.tomorrow && !city.cityKey) {
    nextPrayer.time = calculatePrayerTimings(adjacentDay(egyptDateKey,1), city).fajr
  }
  const remaining = prayers ? getRemainingText(nextPrayer, now,city.timeZone,language) : { text: "--" }
  const allPrayers = Object.entries(prayers || unavailablePrayers) as Array<[PrayerKey, string]>

  return (
    <section className="prayer-widget-card">
      <style jsx>{`
        .prayer-widget-card {
          height: 100%;
          display: flex;
          flex-direction: column;
          border-radius: 1rem;
          overflow: hidden;
          background: hsl(var(--card));
          border: 1px solid hsl(var(--border));
        }
        .prayer-top {
          flex: 1;
          background: var(--tint);
          padding: 1.1rem 1rem;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 1rem;
        }
        .prayer-top-left {
          display: flex;
          align-items: center;
          gap: 0.75rem;
        }
        .prayer-icon-wrap {
          width: 48px;
          height: 48px;
          border-radius: 14px;
          background: hsl(var(--card));
          display: flex;
          align-items: center;
          justify-content: center;
          color: hsl(var(--primary));
          flex-shrink: 0;
        }
        .prayer-top-text h3 {
          margin: 0;
          font-size: 0.8rem;
          font-weight: 600;
          color: hsl(var(--muted-foreground));
          letter-spacing: 0.02em;
        }
        .prayer-top-text .prayer-name {
          margin: 0;
          font-size: 1.6rem;
          font-weight: 800;
          color: hsl(var(--foreground));
          line-height: 1.2;
        }
        .prayer-top-right {
          text-align: end;
        }
        @media (max-width: 360px) {
          .prayer-top { gap: 6px; padding-inline: 10px; }
          .prayer-top-left { gap: 6px; }
          .prayer-top .prayer-icon-wrap { display: none; }
        }
        .prayer-time-big {
          font-size: 2rem;
          font-weight: 800;
          color: hsl(var(--foreground));
          font-variant-numeric: tabular-nums;
          line-height: 1;
          direction: ltr;
        }
        .prayer-countdown {
          margin-top: 0.4rem;
          display: inline-flex;
          align-items: center;
          gap: 0.3rem;
          padding: 0.25rem 0.65rem;
          border-radius: 20px;
          background: hsl(var(--card));
          font-size: 0.72rem;
          font-weight: 700;
          color: hsl(var(--foreground));
        }
        .countdown-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: hsl(var(--primary));
          animation: pulse-dot 2s ease-in-out infinite;
        }
        @keyframes pulse-dot {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.5; transform: scale(0.7); }
        }
        .prayer-city {
          padding: 0 1rem;
          min-height: 2.75rem;
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.4rem;
          font-size: 0.72rem;
          color: hsl(var(--muted-foreground));
        }
        .prayer-times-row {
          display: grid;
          grid-template-columns: repeat(5, 1fr);
          gap: 0;
          border-top: 1px solid hsl(var(--border));
        }
        .prayer-time-item {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.2rem;
          padding: 0.65rem 0.25rem;
          border-left: 1px solid hsl(var(--border));
          transition: background 0.2s;
        }
        .prayer-time-item:last-child {
          border-left: none;
        }
        .prayer-time-item.is-next {
          background: hsl(var(--primary) / 0.06);
        }
        .dark .prayer-time-item.is-next {
          background: hsl(var(--primary) / 0.1);
        }
        .prayer-time-label {
          font-size: 0.65rem;
          font-weight: 600;
          color: hsl(var(--muted-foreground));
        }
        .prayer-time-item.is-next .prayer-time-label {
          color: hsl(var(--primary));
          font-weight: 700;
        }
        .prayer-time-value {
          font-size: 0.72rem;
          font-weight: 700;
          color: hsl(var(--foreground));
          direction: ltr;
        }
        .prayer-time-item.is-next .prayer-time-value {
          color: hsl(var(--primary));
        }
      `}</style>

      <div className="prayer-top">
        <div className="prayer-top-left">
          <div className="prayer-icon-wrap">
            <NextIcon size={26} strokeWidth={1.7} fill="currentColor" fillOpacity={0.1} aria-hidden="true" />
          </div>
          <div className="prayer-top-text">
            <h3>{t("الصلاة القادمة")}</h3>
            <p className="prayer-name">{t(nextPrayer.name)}</p>
          </div>
        </div>
        <div className="prayer-top-right">
          <div className="prayer-time-big">{nextPrayer.time}</div>
          <div className="prayer-countdown">
            <span className="countdown-dot" />
            {prayers && nextPrayer.time !== "--:--" ? (language === "ar" ? `بعد ${remaining.text}` : `In ${remaining.text}`) : loading ? t("جاري التحديث...") : t("المواقيت غير متاحة")}
          </div>
        </div>
      </div>

      <div className="prayer-city">
        <MapPin size={14} aria-hidden="true" />
        {t(city.label)} {loading ? t("• جاري التحديث...") : ""}
        {error && (
          <button type="button" className="ms-2 rounded border border-current px-2 py-1 text-xs" onClick={() => setRetryToken((token) => token + 1)}>
            {t("إعادة المحاولة")}
          </button>
        )}
        {onQibla && (
          <button type="button" onClick={onQibla} className="ms-auto flex min-h-11 items-center gap-1.5 text-xs font-bold text-[hsl(var(--primary))] hover:underline">
            <Compass size={16} aria-hidden="true" />
            {t("اتجاه القبلة")}
          </button>
        )}
      </div>

      <div className="prayer-times-row">
        {allPrayers.map(([key, time]) => {
          const Icon = prayerIcons[key]
          return (
            <div key={key} className={`prayer-time-item ${prayers && key === nextPrayer.key ? "is-next" : ""}`}>
              <Icon size={17} className="text-[hsl(var(--primary))]" aria-hidden="true" />
              <span className="prayer-time-label">{t(prayerLabels[key])}</span>
              <span className="prayer-time-value">{time}</span>
            </div>
          )
        })}
      </div>
    </section>
  )
}
