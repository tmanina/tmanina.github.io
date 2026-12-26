"use client"

import * as React from "react"
import {
  CheckCircle2,
  Compass,
  Info,
  Loader2,
  LocateFixed,
  MapPin,
  Navigation,
  RotateCw,
  Sparkles,
} from "lucide-react"
import { FloatingToast, type ToastVariant } from "@/components/floating-toast"
import { egyptCities, type City, type CityInfo } from "@/lib/egypt-prayer-cities"
import {
  calculateDistanceToKaabaKm,
  calculateQiblaBearing,
  findNearestEgyptCity,
  getCompassDirectionLabel,
  loadInitialQiblaLocation,
  saveQiblaLocation,
  shortestAngleDelta,
  type SavedQiblaLocation,
} from "@/lib/qibla"

const cityOptions = Object.entries(egyptCities) as Array<[City, CityInfo]>
const ar = (n: number) => n.toLocaleString("ar-EG")
const ALIGNMENT_TOLERANCE_DEG = 5

type DeviceOrientationEventWithPermission = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<"granted" | "denied">
}

interface CompassEvent extends DeviceOrientationEvent {
  webkitCompassHeading?: number
}

export function QiblaCompass() {
  const [location, setLocation] = React.useState<SavedQiblaLocation>(() => loadInitialQiblaLocation())
  const [detectingGps, setDetectingGps] = React.useState(false)
  const [compassActive, setCompassActive] = React.useState(false)
  const [compassSupported, setCompassSupported] = React.useState<boolean | null>(null)
  const [deviceHeading, setDeviceHeading] = React.useState<number | null>(null)
  const [toast, setToast] = React.useState<{ message: string; variant: ToastVariant } | null>(null)

  const smoothedHeadingRef = React.useRef<number | null>(null)
  const wasAlignedRef = React.useRef(false)

  // Keep synced if user changes governorate in Prayer Times
  React.useEffect(() => {
    const syncFromCity = () => {
      const current = loadInitialQiblaLocation()
      setLocation(current)
    }
    window.addEventListener("tmanina-city-updated", syncFromCity)
    return () => window.removeEventListener("tmanina-city-updated", syncFromCity)
  }, [])

  const qiblaBearing = React.useMemo(
    () => calculateQiblaBearing(location.latitude, location.longitude),
    [location.latitude, location.longitude]
  )
  const distanceKm = React.useMemo(
    () => calculateDistanceToKaabaKm(location.latitude, location.longitude),
    [location.latitude, location.longitude]
  )
  const directionLabel = React.useMemo(
    () => getCompassDirectionLabel(qiblaBearing),
    [qiblaBearing]
  )

  const angleDelta =
    deviceHeading !== null ? shortestAngleDelta(deviceHeading, qiblaBearing) : null
  const isAligned =
    angleDelta !== null && Math.abs(angleDelta) <= ALIGNMENT_TOLERANCE_DEG

  // Gentle haptic confirmation when user aligns with the Qibla
  React.useEffect(() => {
    if (isAligned && !wasAlignedRef.current) {
      wasAlignedRef.current = true
      if (typeof navigator !== "undefined" && navigator.vibrate) {
        try {
          navigator.vibrate(60)
        } catch {
          // ignore
        }
      }
    } else if (!isAligned) {
      wasAlignedRef.current = false
    }
  }, [isAligned])

  // Subscribe to device compass sensor once activated
  React.useEffect(() => {
    if (!compassActive || typeof window === "undefined") return

    let receivedEvent = false
    const handleOrientation = (rawEvent: Event) => {
      const event = rawEvent as CompassEvent
      let heading: number | null = null

      if (typeof event.webkitCompassHeading === "number" && Number.isFinite(event.webkitCompassHeading)) {
        heading = event.webkitCompassHeading
      } else if (typeof event.alpha === "number" && Number.isFinite(event.alpha)) {
        heading = (360 - event.alpha) % 360
      }

      if (heading === null) return
      receivedEvent = true
      setCompassSupported(true)

      // Smooth circular interpolation to eliminate jitter
      const prev = smoothedHeadingRef.current
      if (prev === null) {
        smoothedHeadingRef.current = heading
      } else {
        const diff = ((heading - prev + 540) % 360) - 180
        smoothedHeadingRef.current = (prev + diff * 0.22 + 360) % 360
      }
      setDeviceHeading(Math.round(smoothedHeadingRef.current))
    }

    const useAbsolute = "ondeviceorientationabsolute" in window
    const eventName = useAbsolute ? "deviceorientationabsolute" : "deviceorientation"
    window.addEventListener(eventName, handleOrientation, true)

    const fallbackTimer = window.setTimeout(() => {
      if (!receivedEvent) {
        setCompassSupported(false)
      }
    }, 1800)

    return () => {
      window.clearTimeout(fallbackTimer)
      window.removeEventListener(eventName, handleOrientation, true)
    }
  }, [compassActive])

  const handleRequestGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setToast({
        message: "متصفحك لا يدعم تحديد الموقع بـ GPS. يمكنك اختيار محافظتك من القائمة.",
        variant: "warning",
      })
      return
    }

    setDetectingGps(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords
        const nearestCity = findNearestEgyptCity(latitude, longitude)
        const nextLocation: SavedQiblaLocation = {
          latitude,
          longitude,
          label: `موقعك الحالي (بالقرب من ${egyptCities[nearestCity].name})`,
          source: "gps",
          cityKey: nearestCity,
          accuracy: Math.round(accuracy),
          updatedAt: Date.now(),
        }
        setLocation(nextLocation)
        saveQiblaLocation(nextLocation)
        setDetectingGps(false)
        setToast({
          message: "تم تحديد موقعك عبر GPS وتحديث اتجاه القبلة",
          variant: "success",
        })
      },
      (err) => {
        setDetectingGps(false)
        const denied = err.code === err.PERMISSION_DENIED
        setToast({
          message: denied
            ? "لم يتم منح إذن الموقع (GPS). يمكنك تفعيله من إعدادات المتصفح أو اختيار المحافظة يدوياً."
            : "تعذّر الحصول على إشارة GPS حالياً. حاول مجدداً في مكان مفتوح.",
          variant: "warning",
        })
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60 * 1000 }
    )
  }

  const handleEnableCompass = async () => {
    if (typeof window === "undefined" || typeof DeviceOrientationEvent === "undefined") {
      setCompassSupported(false)
      setToast({
        message: "جهازك لا يدعم حساس البوصلة الحية — يمكنك الاعتماد على زاوية القبلة من الشمال.",
        variant: "info",
      })
      return
    }

    const DOE = DeviceOrientationEvent as DeviceOrientationEventWithPermission
    if (typeof DOE.requestPermission === "function") {
      try {
        const perm = await DOE.requestPermission()
        if (perm !== "granted") {
          setToast({
            message: "لم يتم منح إذن حساس البوصلة في جهازك.",
            variant: "warning",
          })
          return
        }
      } catch {
        setToast({
          message: "تعذّر طلب إذن حساس البوصلة.",
          variant: "warning",
        })
        return
      }
    }

    smoothedHeadingRef.current = null
    setCompassActive(true)
    setToast({
      message: "تم تفعيل البوصلة الحية — وجّه هاتفك بشكل أفقي نحو اتجاه القبلة.",
      variant: "success",
    })
  }

  const handleCitySelect = (cityKey: City) => {
    const info = egyptCities[cityKey]
    const nextLocation: SavedQiblaLocation = {
      latitude: info.latitude,
      longitude: info.longitude,
      label: `${info.name}، مصر`,
      source: "city",
      cityKey,
      updatedAt: Date.now(),
    }
    setLocation(nextLocation)
    saveQiblaLocation(nextLocation)
    setToast({
      message: `تم ضبط القبلة ومواقيت الصلاة على محافظة ${info.name}.`,
      variant: "success",
    })
  }

  // Dial rotates opposite to deviceHeading so North stays aligned with real North.
  // When compass is inactive/unavailable, dial stays fixed with North at top (0°).
  const dialRotation = deviceHeading !== null ? -deviceHeading : 0

  return (
    <section dir="rtl" className="mx-auto w-full max-w-3xl space-y-3 pb-24 lg:pb-8">
      {/* Compact Gradient Header */}
      <div className="relative overflow-hidden rounded-2xl border border-[hsl(var(--primary)/0.24)] bg-gradient-to-l from-[var(--action)] via-[var(--action)] to-[var(--ink)] p-3.5 text-white shadow-lg dark:border-[hsl(var(--primary)/0.3)] dark:from-[#2b2313] dark:via-[#1f1a0f] dark:to-[#14110a] dark:text-[#f8ebd0] sm:rounded-3xl sm:p-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-10 -top-10 size-36 rounded-full bg-white/10 blur-3xl dark:bg-[#dcc18a]/15"
        />

        <div className="relative space-y-2.5">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="m-0 text-lg font-extrabold leading-tight sm:text-xl">اتجاه القبلة</h2>
              <div className="flex shrink-0 items-center gap-1.5 text-xs font-bold">
                <span className="inline-flex items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-2 py-1 backdrop-blur-sm">
                  <span className="sr-only">الزاوية</span>
                  <strong className="font-mono text-sm font-extrabold tabular-nums" dir="ltr">
                    {ar(Math.round(qiblaBearing))}°
                  </strong>
                </span>
                <span className="inline-flex items-center rounded-xl border border-white/20 bg-white/10 px-2 py-1 font-extrabold backdrop-blur-sm">
                  <span className="sr-only">المسافة للكعبة</span>{ar(distanceKm)} كم
                </span>
              </div>
            </div>
            <p className="m-0 mt-1 flex items-center gap-1 text-xs font-medium opacity-90">
              <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{location.label}</span>
            </p>
          </div>

          {/* Primary Action Buttons: GPS + Live Compass */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleRequestGps}
              disabled={detectingGps}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-extrabold text-[var(--ink)] shadow-sm transition hover:bg-white/95 active:scale-95 disabled:opacity-70 dark:bg-[#dcc18a] dark:text-[#1c1608] sm:text-sm"
            >
              {detectingGps ? (
                <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" />
              ) : (
                <LocateFixed className="size-4 shrink-0" aria-hidden="true" />
              )}
              <span className="text-center">{detectingGps ? "جارٍ التحديد..." : "موقعي"}</span>
            </button>

            <button
              type="button"
              onClick={handleEnableCompass}
              aria-pressed={compassActive && deviceHeading !== null}
              className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-extrabold transition active:scale-95 sm:text-sm ${
                compassActive && deviceHeading !== null
                  ? "border-emerald-300/60 bg-emerald-500/25 text-white"
                  : "border-white/30 bg-white/15 text-white backdrop-blur-sm hover:bg-white/25"
              }`}
            >
              {compassActive && deviceHeading === null && compassSupported === null ? (
                <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" />
              ) : (
                <Navigation className="size-4 shrink-0" aria-hidden="true" />
              )}
              <span className="text-center">
                {compassActive && deviceHeading !== null
                  ? "البوصلة مفعّلة"
                  : compassActive && compassSupported === null
                    ? "جارٍ التفعيل..."
                    : "تفعيل البوصلة"}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Compass Dial Card */}
      <div
        className={`relative flex flex-col items-center rounded-2xl border px-4 py-3.5 shadow-md transition-colors duration-300 sm:rounded-3xl sm:p-5 ${
          isAligned
            ? "border-emerald-500/60 bg-gradient-to-b from-emerald-500/10 to-[hsl(var(--card))] ring-2 ring-emerald-500/25"
            : "border-[hsl(var(--border))] bg-[hsl(var(--card))]"
        }`}
      >
        {/* Top Alignment Status Pill */}
        <div className="mb-2.5 text-center">
          {isAligned ? (
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3.5 py-1 text-xs font-extrabold text-emerald-700 dark:text-emerald-300 sm:text-sm">
              <CheckCircle2 className="size-4" aria-hidden="true" />
              <span>باتجاه القبلة</span>
              <Sparkles className="size-3.5" aria-hidden="true" />
            </div>
          ) : angleDelta !== null ? (
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--tint)] px-3.5 py-1 text-xs font-extrabold text-[var(--ink)] dark:bg-[hsl(var(--primary)/0.16)] dark:text-[hsl(var(--primary))] sm:text-sm">
              <RotateCw
                className={`size-4 ${angleDelta < 0 ? "-scale-x-100" : ""}`}
                aria-hidden="true"
              />
              <span>
                {angleDelta > 0
                  ? `استدر يميناً ${ar(Math.abs(angleDelta))}°`
                  : `استدر يساراً ${ar(Math.abs(angleDelta))}°`}
              </span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--tint)] px-3.5 py-1 text-xs font-bold text-[var(--ink)] dark:bg-[hsl(var(--primary)/0.16)] dark:text-[hsl(var(--primary))] sm:text-sm">
              <Compass className="size-4" aria-hidden="true" />
              <span>باتجاه {directionLabel}</span>
            </div>
          )}
        </div>

        {/* Fixed Top Phone Pointer */}
        <div
          aria-hidden="true"
          className={`mb-1 h-2.5 w-2.5 rotate-45 rounded-[2px] transition-colors ${
            isAligned ? "bg-emerald-500 shadow-md shadow-emerald-500/50" : "bg-[hsl(var(--primary))]"
          }`}
        />

        {/* Responsive 360° Compass Dial */}
        <div className="relative flex aspect-square w-[clamp(180px,min(100%,calc(100vh_-_390px)),300px)] items-center justify-center">
          <svg
            viewBox="0 0 300 300"
            className="size-full select-none drop-shadow-sm"
            role="img"
            aria-label={`بوصلة القبلة — الزاوية ${Math.round(qiblaBearing)} درجة باتجاه ${directionLabel}`}
          >
            {/* Outer Bezel */}
            <circle
              cx="150"
              cy="150"
              r="142"
              fill="hsl(var(--background))"
              stroke={isAligned ? "#10b981" : "hsl(var(--border))"}
              strokeWidth={isAligned ? "4" : "2.5"}
            />
            <circle
              cx="150"
              cy="150"
              r="130"
              fill="none"
              stroke="hsl(var(--border))"
              strokeWidth="1"
              strokeDasharray="3 4"
            />

            {/* Rotating Dial Group (North + Degree Ticks + Qibla Pointer) */}
            <g
              style={{
                transform: `rotate(${dialRotation}deg)`,
                transformOrigin: "150px 150px",
                transition: "transform 180ms ease-out",
              }}
            >
              {/* 72 degree ticks (every 5°) */}
              {Array.from({ length: 72 }).map((_, i) => {
                const deg = i * 5
                const isMajor = deg % 30 === 0
                const isCardinal = deg % 90 === 0
                return (
                  <line
                    key={deg}
                    x1="150"
                    y1={isCardinal ? "14" : isMajor ? "17" : "21"}
                    x2="150"
                    y2="27"
                    stroke={
                      deg === 0
                        ? "#e11d48"
                        : isMajor
                          ? "hsl(var(--foreground))"
                          : "hsl(var(--muted-foreground))"
                    }
                    strokeWidth={isCardinal ? "2.6" : isMajor ? "1.8" : "1"}
                    strokeLinecap="round"
                    opacity={isMajor ? 0.85 : 0.4}
                    transform={`rotate(${deg} 150 150)`}
                  />
                )
              })}

              {/* Cardinal Labels */}
              <text x="150" y="47" textAnchor="middle" fill="#e11d48" fontSize="14" fontWeight="800">
                ش
              </text>
              <text x="255" y="155" textAnchor="middle" fill="hsl(var(--muted-foreground))" fontSize="13" fontWeight="700">
                ق
              </text>
              <text x="150" y="264" textAnchor="middle" fill="hsl(var(--muted-foreground))" fontSize="13" fontWeight="700">
                ج
              </text>
              <text x="45" y="155" textAnchor="middle" fill="hsl(var(--muted-foreground))" fontSize="13" fontWeight="700">
                غ
              </text>

              {/* Qibla Direction Needle & Kaaba Emblem */}
              <g transform={`rotate(${qiblaBearing} 150 150)`}>
                {/* Subtle Qibla Ray */}
                <line
                  x1="150"
                  y1="150"
                  x2="150"
                  y2="58"
                  stroke={isAligned ? "#10b981" : "hsl(var(--primary))"}
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                {/* Tail */}
                <line
                  x1="150"
                  y1="150"
                  x2="150"
                  y2="205"
                  stroke="hsl(var(--muted-foreground))"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  opacity="0.35"
                />
                {/* Arrowhead */}
                <polygon
                  points="150,48 142,64 158,64"
                  fill={isAligned ? "#10b981" : "hsl(var(--primary))"}
                />
                {/* Kaaba Cube Badge on Qibla Rim */}
                <g transform="translate(138, 22)">
                  <rect
                    x="0"
                    y="0"
                    width="24"
                    height="24"
                    rx="5"
                    fill="#181512"
                    stroke={isAligned ? "#10b981" : "#dcc18a"}
                    strokeWidth="2"
                  />
                  {/* Gold Kiswah Band */}
                  <rect x="2" y="6" width="20" height="3.2" fill="#dcc18a" />
                </g>
              </g>

              {/* Center Hub */}
              <circle
                cx="150"
                cy="150"
                r="10"
                fill={isAligned ? "#10b981" : "hsl(var(--primary))"}
                stroke="hsl(var(--card))"
                strokeWidth="3"
              />
            </g>
          </svg>
        </div>

        {/* Sensor Readout / Fallback Tip */}
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2 text-center text-xs font-semibold text-[hsl(var(--muted-foreground))]">
          {deviceHeading !== null ? (
            <span>
              اتجاه الهاتف: <strong className="font-mono text-[hsl(var(--foreground))]">{deviceHeading}°</strong>
            </span>
          ) : compassSupported === false ? (
            <span>لا يتوفر حساس بوصلة — وجّه (ش) نحو الشمال.</span>
          ) : (
            <span>فعّل البوصلة للدوران التلقائي، أو وجّه (ش) نحو الشمال.</span>
          )}
        </div>
      </div>

      {/* Manual Governorate Selector (synced with Prayer Times) + Calibration Guide */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        <div className="rounded-3xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-4 shadow-sm">
          <label
            htmlFor="qibla-city-select"
            className="mb-2 flex items-center gap-2 text-sm font-extrabold text-[hsl(var(--foreground))]"
          >
            <MapPin className="size-4 text-[hsl(var(--primary))]" aria-hidden="true" />
            <span>أو اختر محافظتك (متزامنة مع المواقيت)</span>
          </label>
          <select
            id="qibla-city-select"
            value={location.cityKey ?? "cairo"}
            onChange={(e) => handleCitySelect(e.target.value as City)}
            className="h-11 w-full rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3.5 text-sm font-bold text-[hsl(var(--foreground))] outline-none transition focus:border-[hsl(var(--primary))]"
          >
            {cityOptions.map(([cityKey, info]) => (
              <option key={cityKey} value={cityKey}>
                {info.name}
              </option>
            ))}
          </select>
          {location.source === "gps" && location.accuracy && (
            <p className="m-0 mt-2 text-xs text-[hsl(var(--muted-foreground))]">
              نطاق دقة GPS: ±{ar(location.accuracy)} م
            </p>
          )}
        </div>

        <div className="flex items-start gap-3 rounded-3xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-4 shadow-sm">
          <div className="grid size-10 shrink-0 place-items-center rounded-2xl bg-[var(--tint)] text-[var(--ink)] dark:bg-[hsl(var(--primary)/0.16)] dark:text-[hsl(var(--primary))]">
            <Info className="size-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h4 className="m-0 text-sm font-extrabold text-[hsl(var(--foreground))]">
              نصيحة لمعايرة البوصلة
            </h4>
            <p className="m-0 text-xs leading-relaxed text-[hsl(var(--muted-foreground))]">
              أمسك الهاتف بشكل أفقي مسطّح بعيداً عن الأجسام المعدنية أو المغناطيس، وحرّكه على شكل رقم (8) لمعايرة الحساس إن لزم.
            </p>
          </div>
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
