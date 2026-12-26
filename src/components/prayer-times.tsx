"use client"

import * as React from "react"
import {
  BellRing,
  CalendarDays,
  CloudSun,
  Compass,
  Landmark,
  Loader2,
  LocateFixed,
  MapPin,
  Moon,
  RefreshCw,
  Sparkles,
  Square,
  Sun,
  Sunrise,
  Sunset,
  Volume2,
  VolumeX,
  type LucideIcon,
} from "lucide-react"
import { FloatingToast } from "@/components/floating-toast"
import type { ToastVariant } from "@/components/floating-toast"
import { egyptCities, type City, type CityInfo } from "@/lib/egypt-prayer-cities"
import {
  getEgyptClock,
  getEgyptDateKey,
  getPrayerTimingsUrl,
  parsePrayerTimings,
  type PrayerTimings,
} from "@/lib/prayer-timings"
import {
  loadTakbirSettings,
  playTakbirAudio,
  saveTakbirSettings,
  stopTakbirAudio,
  TAKBIR_PRAYER_META,
  TAKBIR_PRAYER_ORDER,
  type TakbirPrayerKey,
  type TakbirSettings,
} from "@/lib/prayer-takbir"

const PRAYER_CITY_STORAGE_KEY = "selectedPrayerCity"
const DEFAULT_CITY: City = "cairo"

const cityOptions = Object.entries(egyptCities) as Array<[City, CityInfo]>

interface PrayerTimesProps {
  qiblaRef?: React.Ref<HTMLDivElement>
  country: string
  city: string
}

const normalizeCity = (value: string) => value.trim().toLowerCase().replace(/\s+/g, "-")

const resolveCity = (city: string): City => {
  const normalizedCity = normalizeCity(city)
  const cityEntry = cityOptions.find(([cityKey, cityInfo]) => {
    return cityKey === normalizedCity || normalizeCity(cityInfo.englishName) === normalizedCity
  })

  return cityEntry?.[0] ?? DEFAULT_CITY
}

const getStoredCity = (): City | null => {
  if (typeof window === "undefined") return null

  try {
    const savedCity = window.localStorage.getItem(PRAYER_CITY_STORAGE_KEY)
    if (savedCity && Object.prototype.hasOwnProperty.call(egyptCities, savedCity)) {
      return savedCity as City
    }
  } catch {
    return null
  }

  return null
}

const saveCity = (city: City) => {
  if (typeof window === "undefined") return

  try {
    window.localStorage.setItem(PRAYER_CITY_STORAGE_KEY, city)
    window.dispatchEvent(new Event("tmanina-city-updated"))
  } catch {
    // localStorage may be unavailable in private browsing or restricted contexts.
  }
}

const getDistanceInKm = (
  first: Pick<CityInfo, "latitude" | "longitude">,
  second: Pick<CityInfo, "latitude" | "longitude">
) => {
  const earthRadiusKm = 6371
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180
  const latitudeDiff = toRadians(second.latitude - first.latitude)
  const longitudeDiff = toRadians(second.longitude - first.longitude)
  const firstLatitude = toRadians(first.latitude)
  const secondLatitude = toRadians(second.latitude)

  const distance =
    Math.sin(latitudeDiff / 2) ** 2 +
    Math.cos(firstLatitude) * Math.cos(secondLatitude) * Math.sin(longitudeDiff / 2) ** 2

  return 2 * earthRadiusKm * Math.atan2(Math.sqrt(distance), Math.sqrt(1 - distance))
}

const findNearestCity = (latitude: number, longitude: number): City => {
  return cityOptions.reduce<{ city: City; distance: number }>(
    (nearest, [cityKey, cityInfo]) => {
      const distance = getDistanceInKm(
        { latitude, longitude },
        { latitude: cityInfo.latitude, longitude: cityInfo.longitude }
      )

      return distance < nearest.distance ? { city: cityKey, distance } : nearest
    },
    { city: DEFAULT_CITY, distance: Number.POSITIVE_INFINITY }
  ).city
}

export function PrayerTimes({ city, qiblaRef }: PrayerTimesProps) {
  const [currentTime, setCurrentTime] = React.useState(new Date())
  const [selectedCity, setSelectedCity] = React.useState<City>(() => {
    return getStoredCity() ?? resolveCity(city)
  })
  const [prayerTimesData, setPrayerTimesData] = React.useState<PrayerTimings | null>(null)
  const [qiblaDirection, setQiblaDirection] = React.useState<number | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [timingsError, setTimingsError] = React.useState(false)
  const [retryToken, setRetryToken] = React.useState(0)
  const [detectingLocation, setDetectingLocation] = React.useState(false)
  const [isClient, setIsClient] = React.useState(false)
  const [takbirSettings, setTakbirSettings] = React.useState<TakbirSettings>(() => loadTakbirSettings())
  const [playingPreview, setPlayingPreview] = React.useState<"regular" | "fajr" | null>(null)
  const [toast, setToast] = React.useState<{ message: string; variant: ToastVariant } | null>(null)
  const egyptDateKey = getEgyptDateKey(currentTime)

  React.useEffect(() => {
    return () => stopTakbirAudio()
  }, [])

  const showToast = React.useCallback((message: string, variant: ToastVariant = "info") => {
    setToast({ message, variant })
  }, [])

  const toggleTakbirEnabled = () => {
    const next: TakbirSettings = { ...takbirSettings, enabled: !takbirSettings.enabled }
    setTakbirSettings(next)
    saveTakbirSettings(next)
    if (next.enabled) {
      showToast(`تم تفعيل تنبيه التكبير لمواقيت محافظة ${egyptCities[selectedCity].name}`, "success")
    } else {
      stopTakbirAudio()
      setPlayingPreview(null)
      showToast("تم إيقاف تنبيه التكبير عند دخول وقت الصلاة", "info")
    }
  }

  const toggleTakbirPrayer = (key: TakbirPrayerKey) => {
    const next: TakbirSettings = {
      ...takbirSettings,
      prayers: { ...takbirSettings.prayers, [key]: !takbirSettings.prayers[key] },
    }
    setTakbirSettings(next)
    saveTakbirSettings(next)
  }

  const handlePreviewTakbir = async (kind: "regular" | "fajr") => {
    if (playingPreview === kind) {
      stopTakbirAudio()
      setPlayingPreview(null)
      return
    }
    setPlayingPreview(kind)
    const ok = await playTakbirAudio(kind, () => setPlayingPreview(null))
    if (!ok) {
      setPlayingPreview(null)
      showToast("تعذّر تشغيل صوت التكبير — تحقّق من صوت الجهاز.", "warning")
    }
  }

  const handleCityChange = (newCity: City) => {
    setSelectedCity(newCity)
    saveCity(newCity)
  }

  const handleUseCurrentLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      showToast("متصفحك لا يدعم تحديد الموقع. اختر المحافظة يدويًا.", "warning")
      return
    }

    setDetectingLocation(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nearestCity = findNearestCity(position.coords.latitude, position.coords.longitude)
        handleCityChange(nearestCity)
        showToast(`تم اختيار أقرب محافظة: ${egyptCities[nearestCity].name}`, "success")
        setDetectingLocation(false)
      },
      () => {
        showToast("تعذر تحديد موقعك. يمكنك اختيار المحافظة من القائمة.", "warning")
        setDetectingLocation(false)
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 1000 * 60 * 30 }
    )
  }

  React.useEffect(() => {
    const controller = new AbortController()
    const cityInfo = egyptCities[selectedCity]
    setPrayerTimesData(null)
    setTimingsError(false)
    setLoading(true)
    setQiblaDirection(null)

    const fetchPrayerTimes = async () => {
      try {
        const prayerResponse = await fetch(getPrayerTimingsUrl(egyptDateKey, cityInfo), {
          signal: controller.signal,
        })
        if (!prayerResponse.ok) throw new Error("Prayer times request failed")
        const timings = parsePrayerTimings(await prayerResponse.json())
        if (!timings) throw new Error("Prayer times response was malformed")
        if (!controller.signal.aborted) setPrayerTimesData(timings)
      } catch (error) {
        if (controller.signal.aborted) return
        console.error("Error fetching prayer times:", error)
        setTimingsError(true)
        showToast("تعذر تحديث مواقيت الصلاة الآن. أعد المحاولة عند توفر الاتصال.", "warning")
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    const fetchQibla = async () => {
      try {
        const qiblaResponse = await fetch(
          `https://api.aladhan.com/v1/qibla/${cityInfo.latitude}/${cityInfo.longitude}`,
          { signal: controller.signal }
        )
        if (!qiblaResponse.ok) throw new Error("Qibla request failed")
        const qiblaData = await qiblaResponse.json()
        if (qiblaData.code === 200 && Number.isFinite(qiblaData.data?.direction)) {
          if (!controller.signal.aborted) setQiblaDirection(Math.round(qiblaData.data.direction))
        } else {
          throw new Error("Qibla response was malformed")
        }
      } catch (error) {
        if (!controller.signal.aborted) console.error("Error fetching Qibla direction:", error)
      }
    }

    fetchPrayerTimes()
    fetchQibla()
    return () => controller.abort()
  }, [selectedCity, egyptDateKey, retryToken, showToast])

  React.useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date())
    }, 1000)
    setIsClient(true)
    return () => clearInterval(timer)
  }, [])

  const cityData = egyptCities[selectedCity]

  const unavailablePrayerTimes: PrayerTimings = {
    fajr: "--:--",
    sunrise: "--:--",
    dhuhr: "--:--",
    asr: "--:--",
    maghrib: "--:--",
    isha: "--:--",
  }

  const times = prayerTimesData || unavailablePrayerTimes

  const prayerTimes: Array<{ name: string; time: string; Icon: LucideIcon; subtitle: string }> = [
    { name: "الفجر", time: times.fajr, Icon: Sunrise, subtitle: "بداية اليوم" },
    { name: "الشروق", time: times.sunrise, Icon: Sun, subtitle: "طلوع الشمس" },
    { name: "الظهر", time: times.dhuhr, Icon: Sun, subtitle: "منتصف النهار" },
    { name: "العصر", time: times.asr, Icon: CloudSun, subtitle: "آخر النهار" },
    { name: "المغرب", time: times.maghrib, Icon: Sunset, subtitle: "غروب الشمس" },
    { name: "العشاء", time: times.isha, Icon: Moon, subtitle: "سكون الليل" },
  ]

  const { hour: currentHour, minute: currentMinute, second: currentSeconds } = getEgyptClock(currentTime)
  const upcomingPrayers = prayerTimes.filter((prayer) => prayer.name !== "الشروق")

  const getCurrentPrayerIndex = () => {
    const currentTimeMinutes = currentHour * 60 + currentMinute

    for (let i = 0; i < upcomingPrayers.length; i++) {
      const [hour, minute] = upcomingPrayers[i].time.split(":").map(Number)
      const prayerTimeMinutes = hour * 60 + minute
      if (currentTimeMinutes < prayerTimeMinutes) {
        return i
      }
    }
    return 0
  }

  const nextPrayerIndex = prayerTimesData ? getCurrentPrayerIndex() : -1
  const nextPrayer =
    nextPrayerIndex >= 0
      ? upcomingPrayers[nextPrayerIndex]
      : { name: "غير متاح", time: "--:--" }

  const getTimeRemaining = () => {
    const [prayerHour, prayerMinute] = nextPrayer.time.split(":").map(Number)
    let remainingSeconds =
      (prayerHour * 60 + prayerMinute) * 60 -
      (currentHour * 60 + currentMinute) * 60 -
      currentSeconds
    if (remainingSeconds <= 0) remainingSeconds += 24 * 60 * 60

    const hours = Math.floor(remainingSeconds / 3600)
    const minutes = Math.floor((remainingSeconds % 3600) / 60)
    const seconds = remainingSeconds % 60

    return { hours, minutes, seconds }
  }

  const timeRemaining = prayerTimesData ? getTimeRemaining() : null

  return (
    <section dir="rtl" className="mx-auto w-full max-w-5xl space-y-5 pb-24 lg:pb-8">
      {/* Premium Hero Banner: City, Live Clock & Next Prayer Countdown */}
      <div className="relative overflow-hidden rounded-3xl border border-[hsl(var(--primary)/0.22)] bg-gradient-to-l from-[var(--action)] via-[var(--action)] to-[var(--ink)] p-5 text-white shadow-xl dark:border-[hsl(var(--primary)/0.28)] dark:from-[#2b2313] dark:via-[#1f1a0f] dark:to-[#14110a] dark:text-[#f8ebd0] sm:p-7">
        {/* Subtle decorative aura */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-16 -top-16 size-56 rounded-full bg-white/10 blur-3xl dark:bg-[#dcc18a]/15"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 right-10 size-52 rounded-full bg-white/10 blur-3xl dark:bg-[#dcc18a]/10"
        />

        <div className="relative space-y-5">
          {/* Top Row: Title + City Selector + Live Clock */}
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold backdrop-blur-sm">
                <Landmark className="size-3.5" aria-hidden="true" />
                <span>مواقيت الصلاة المعتمدة</span>
                {loading && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
              </div>
              <h2 className="m-0 text-2xl font-extrabold tracking-tight sm:text-3xl">
                مواقيت الصلاة
              </h2>
              <p className="m-0 flex items-center gap-1.5 text-sm font-semibold opacity-90">
                <MapPin className="size-4 shrink-0" aria-hidden="true" />
                <span>{cityData.name}، مصر</span>
              </p>
            </div>

            {/* Live Clock */}
            <div className="flex flex-col items-start rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-md md:items-end">
              <div className="font-mono text-3xl font-extrabold tracking-tight tabular-nums sm:text-4xl" dir="ltr">
                {isClient
                  ? currentTime.toLocaleTimeString("en-US", {
                      timeZone: "Africa/Cairo",
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                      hour12: true,
                    })
                  : "00:00:00"}
              </div>
              {isClient && (
                <p className="m-0 mt-1 text-xs font-semibold opacity-85">
                  {currentTime.toLocaleDateString("ar-SA-u-ca-gregory", {
                    timeZone: "Africa/Cairo",
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </p>
              )}
            </div>
          </div>

          {/* City Controls Bar */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <select
                className="h-11 w-full appearance-none rounded-2xl border border-white/25 bg-white/15 px-4 text-sm font-bold text-white shadow-sm outline-none backdrop-blur-sm transition focus:border-white/60 focus:bg-white/20 dark:text-[#f8ebd0]"
                value={selectedCity}
                onChange={(e) => handleCityChange(e.target.value as City)}
                aria-label="اختيار محافظة مواقيت الصلاة"
              >
                {cityOptions.map(([cityKey, cityInfo]) => (
                  <option key={cityKey} value={cityKey} className="bg-[hsl(var(--card))] text-[hsl(var(--foreground))]">
                    {cityInfo.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              disabled={detectingLocation}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-2xl border border-white/25 bg-white/15 px-4 text-sm font-bold text-white backdrop-blur-sm transition hover:bg-white/25 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 dark:text-[#f8ebd0]"
            >
              {detectingLocation ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <LocateFixed className="size-4" aria-hidden="true" />
              )}
              <span>{detectingLocation ? "جاري تحديد الموقع..." : "استخدم موقعي بإذن"}</span>
            </button>
            {timingsError && (
              <button
                type="button"
                onClick={() => setRetryToken((token) => token + 1)}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-2xl bg-white px-4 text-sm font-extrabold text-[var(--ink)] shadow-sm transition hover:bg-white/90"
              >
                <RefreshCw className="size-4" aria-hidden="true" />
                <span>إعادة تحميل المواقيت</span>
              </button>
            )}
          </div>

          {/* Next Prayer + Countdown Strip */}
          <div className="flex flex-col gap-4 rounded-2xl border border-white/15 bg-black/15 p-4 backdrop-blur-md md:flex-row md:items-center md:justify-between dark:bg-black/30">
            <div className="flex items-center justify-between gap-4 md:justify-start">
              <div>
                <p className="m-0 text-xs font-semibold opacity-80">الأذان القادم</p>
                <h3 className="m-0 mt-0.5 text-2xl font-extrabold sm:text-3xl">
                  {nextPrayer.name}
                </h3>
              </div>
              <div className="rounded-2xl border border-white/20 bg-white/15 px-4 py-2 font-mono text-2xl font-extrabold tabular-nums sm:text-3xl" dir="ltr">
                {nextPrayer.time}
              </div>
            </div>

            {/* Countdown */}
            <div className="flex flex-col items-center md:items-end">
              <p className="m-0 mb-2 text-xs font-semibold opacity-80">الوقت المتبقي</p>
              {isClient ? (
                <div className="flex items-center gap-2" dir="ltr">
                  {[
                    { value: timeRemaining ? String(timeRemaining.hours).padStart(2, "0") : "--", label: "ساعة" },
                    { value: timeRemaining ? String(timeRemaining.minutes).padStart(2, "0") : "--", label: "دقيقة" },
                    { value: timeRemaining ? String(timeRemaining.seconds).padStart(2, "0") : "--", label: "ثانية" },
                  ].map((unit, idx) => (
                    <React.Fragment key={unit.label}>
                      {idx > 0 && <span className="pb-4 text-xl font-extrabold opacity-75">:</span>}
                      <div className="flex flex-col items-center">
                        <div className="grid h-14 w-16 place-items-center rounded-2xl border border-white/20 bg-white/15 font-mono text-2xl font-extrabold tabular-nums shadow-inner sm:h-16 sm:w-[70px] sm:text-3xl">
                          {unit.value}
                        </div>
                        <span className="mt-1 text-[11px] font-bold opacity-80">{unit.label}</span>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              ) : (
                <div className="font-mono text-2xl font-bold">--:--:--</div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* All 6 Prayer Cards Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {prayerTimes.map(({ name, time, Icon, subtitle }) => {
          const isNext = name === nextPrayer.name
          return (
            <div
              key={name}
              className={`group relative overflow-hidden rounded-3xl border p-4 transition-all duration-200 ${
                isNext
                  ? "border-[hsl(var(--primary))] bg-gradient-to-b from-[var(--tint)]/75 to-[hsl(var(--card))] shadow-lg ring-2 ring-[hsl(var(--primary)/0.22)] dark:from-[hsl(var(--primary)/0.18)] dark:to-[hsl(var(--card))]"
                  : "border-[hsl(var(--border))] bg-[hsl(var(--card))] shadow-sm hover:-translate-y-0.5 hover:border-[hsl(var(--primary)/0.4)] hover:shadow-md"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div
                  className={`grid size-11 shrink-0 place-items-center rounded-2xl transition-transform duration-200 group-hover:scale-105 ${
                    isNext
                      ? "bg-[var(--action)] text-white shadow-sm dark:bg-[hsl(var(--primary))] dark:text-[#1c1608]"
                      : "bg-[var(--tint)] text-[var(--ink)] dark:bg-[hsl(var(--primary)/0.16)] dark:text-[hsl(var(--primary))]"
                  }`}
                >
                  <Icon className="size-5" aria-hidden="true" />
                </div>

                {isNext && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--action)] px-2.5 py-1 text-[11px] font-extrabold text-white shadow-sm dark:bg-[hsl(var(--primary))] dark:text-[#1c1608]">
                    <BellRing className="size-3" aria-hidden="true" />
                    <span>القادمة</span>
                  </span>
                )}
              </div>

              <div className="mt-3.5">
                <h4 className="m-0 text-base font-extrabold text-[hsl(var(--foreground))]">{name}</h4>
                <p className="m-0 text-xs text-[hsl(var(--muted-foreground))]">{subtitle}</p>
                <div className="mt-2 font-mono text-2xl font-extrabold tracking-tight tabular-nums text-[hsl(var(--primary))] sm:text-3xl" dir="ltr">
                  {time}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Premium Prayer Takbir Alert Card */}
      <div className="overflow-hidden rounded-3xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-l from-[var(--tint)] via-[var(--tint)]/55 to-transparent px-5 py-4 dark:from-[hsl(var(--primary)/0.16)] dark:to-transparent">
          <div className="flex items-center gap-3">
            <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[hsl(var(--card))] text-[hsl(var(--primary))] shadow-sm ring-1 ring-[hsl(var(--border))]">
              {takbirSettings.enabled ? (
                <Volume2 size={21} aria-hidden="true" />
              ) : (
                <VolumeX size={21} aria-hidden="true" />
              )}
            </div>
            <div>
              <h4 className="m-0 text-sm font-extrabold text-[hsl(var(--foreground))] sm:text-base">
                تكبير الأذان عند دخول وقت الصلاة
              </h4>
              <p className="m-0 mt-0.5 text-xs text-[hsl(var(--muted-foreground))]">
                مربوط تلقائيًا بمواقيت محافظة <strong>{egyptCities[selectedCity].name}</strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleTakbirEnabled}
            className={`inline-flex min-h-10 items-center gap-2 rounded-full px-4 py-2 text-xs font-extrabold transition active:scale-95 ${
              takbirSettings.enabled
                ? "bg-[var(--action)] text-white shadow-sm dark:bg-[hsl(var(--primary))] dark:text-[#1c1608]"
                : "border border-[hsl(var(--border))] bg-[hsl(var(--card))] text-[hsl(var(--foreground))] hover:border-[hsl(var(--primary))]"
            }`}
          >
            <BellRing size={15} aria-hidden="true" />
            <span>{takbirSettings.enabled ? "مفعّل ✓" : "تفعيل التكبير"}</span>
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="الصلوات المفعّل لها التكبير">
            {TAKBIR_PRAYER_ORDER.map((key) => {
              const meta = TAKBIR_PRAYER_META[key]
              const active = takbirSettings.prayers[key]
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleTakbirPrayer(key)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition active:scale-95 ${
                    active
                      ? "border-[hsl(var(--primary))] bg-[var(--action)] text-white shadow-sm dark:bg-[hsl(var(--primary))] dark:text-[#1c1608]"
                      : "border-[hsl(var(--border))] bg-[hsl(var(--background))] text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))]"
                  }`}
                >
                  <span>{meta.name}</span>
                  {meta.isFajr && <Sparkles size={12} aria-hidden="true" />}
                </button>
              )
            })}
          </div>

          <p className="m-0 rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--background))]/80 px-3.5 py-2.5 text-xs leading-relaxed text-[hsl(var(--muted-foreground))]">
            عند دخول الوقت يُصدَح بالتكبير فقط (<strong>«الله أكبر، الله أكبر»</strong>) في الظهر والعصر والمغرب والعشاء، وفي <strong>صلاة الفجر فقط</strong> يُصدَح بـ <strong>«الله أكبر، الله أكبر · الصلاة خير من النوم»</strong> بصوت الشيخ مشاري العفاسي.
          </p>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => void handlePreviewTakbir("regular")}
              className={`flex min-h-11 items-center justify-center gap-2 rounded-2xl border px-4 py-2 text-xs font-bold transition active:scale-95 ${
                playingPreview === "regular"
                  ? "border-[hsl(var(--primary))] bg-[var(--action)] text-white dark:bg-[hsl(var(--primary))] dark:text-[#1c1608]"
                  : "border-[hsl(var(--border))] bg-[hsl(var(--background))] text-[hsl(var(--foreground))] hover:border-[hsl(var(--primary))] hover:bg-[var(--tint)]"
              }`}
            >
              {playingPreview === "regular" ? <Square size={14} fill="currentColor" /> : <Volume2 size={15} />}
              <span>{playingPreview === "regular" ? "إيقاف المعاينة" : "سماع التكبير (الظهر – العشاء)"}</span>
            </button>
            <button
              type="button"
              onClick={() => void handlePreviewTakbir("fajr")}
              className={`flex min-h-11 items-center justify-center gap-2 rounded-2xl border px-4 py-2 text-xs font-bold transition active:scale-95 ${
                playingPreview === "fajr"
                  ? "border-[hsl(var(--primary))] bg-[var(--action)] text-white dark:bg-[hsl(var(--primary))] dark:text-[#1c1608]"
                  : "border-[hsl(var(--border))] bg-[hsl(var(--background))] text-[hsl(var(--foreground))] hover:border-[hsl(var(--primary))] hover:bg-[var(--tint)]"
              }`}
            >
              {playingPreview === "fajr" ? <Square size={14} fill="currentColor" /> : <Volume2 size={15} />}
              <span>{playingPreview === "fajr" ? "إيقاف المعاينة" : "سماع تكبير الفجر (الصلاة خير من النوم)"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Hijri Date & Qibla Cards */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        <div className="flex items-center gap-4 rounded-3xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-5 shadow-sm">
          <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-[var(--tint)] text-[var(--ink)] dark:bg-[hsl(var(--primary)/0.16)] dark:text-[hsl(var(--primary))]">
            <CalendarDays className="size-7" aria-hidden="true" />
          </div>
          <div>
            <p className="m-0 text-xs font-bold text-[hsl(var(--muted-foreground))]">التاريخ الهجري</p>
            <p className="m-0 mt-1 text-lg font-extrabold text-[hsl(var(--foreground))]">
              {isClient
                ? currentTime.toLocaleDateString("ar-SA-u-ca-islamic", {
                    timeZone: "Africa/Cairo",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })
                : "..."}
            </p>
          </div>
        </div>

        <div
          ref={qiblaRef}
          tabIndex={-1}
          className="flex items-center justify-between gap-4 rounded-3xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-5 shadow-sm"
        >
          <div className="flex items-center gap-4">
            <div className="relative grid size-14 shrink-0 place-items-center rounded-full border-2 border-[hsl(var(--primary)/0.3)] bg-[var(--tint)] text-[var(--ink)] shadow-inner dark:bg-[hsl(var(--primary)/0.16)] dark:text-[hsl(var(--primary))]">
              <Compass
                className="size-7 transition-transform duration-700 ease-out"
                style={{ transform: `rotate(${qiblaDirection ?? 0}deg)` }}
                aria-hidden="true"
              />
            </div>
            <div>
              <p className="m-0 text-xs font-bold text-[hsl(var(--muted-foreground))]">اتجاه القبلة</p>
              <p className="m-0 mt-1 text-2xl font-extrabold tabular-nums text-[hsl(var(--foreground))]">
                {qiblaDirection === null ? "--" : `${qiblaDirection}°`}
              </p>
              <p className="m-0 text-xs text-[hsl(var(--muted-foreground))]">من الشمال الجغرافي</p>
            </div>
          </div>
          <span className="rounded-full bg-[var(--tint)] px-3 py-1 text-xs font-bold text-[var(--ink)] dark:bg-[hsl(var(--primary)/0.16)] dark:text-[hsl(var(--primary))]">
            {cityData.name}
          </span>
        </div>
      </div>

      <FloatingToast
        message={toast?.message || ""}
        variant={toast?.variant || "info"}
        isVisible={toast !== null}
        onClose={() => setToast(null)}
      />
    </section>
  )
}
