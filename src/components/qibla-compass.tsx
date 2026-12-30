"use client"

import { useLanguage } from "@/components/language-provider"
import * as React from "react"
import { Compass, Navigation, Route } from "lucide-react"
import { usePrayerPlace } from "./use-prayer-place"
import { PrayerPlacePicker } from "./prayer-place-picker"
import s from "./prayer-place.module.css"
import {
  calculateDistanceToKaabaKm,
  calculateQiblaBearing,
  getCompassDirectionLabel,
  shortestAngleDelta,
} from "@/lib/qibla"
import { createPortal } from "react-dom"
import { FloatingToast, type ToastVariant } from "@/components/floating-toast"
const ar = (n: number) => n.toLocaleString("ar-EG")
const ALIGNMENT_TOLERANCE_DEG = 5

type DeviceOrientationEventWithPermission = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<"granted" | "denied">
}

interface CompassEvent extends DeviceOrientationEvent {
  webkitCompassHeading?: number
}

export function QiblaCompass() {
  const { dir, t } = useLanguage()
  const location = usePrayerPlace()
  const [compassActive, setCompassActive] = React.useState(false)
  const [compassSupported, setCompassSupported] = React.useState<boolean | null>(null)
  const [deviceHeading, setDeviceHeading] = React.useState<number | null>(null)
  const [toast, setToast] = React.useState<{ message: string; variant: ToastVariant } | null>(null)

  const smoothedHeadingRef = React.useRef<number | null>(null)
  const wasAlignedRef = React.useRef(false)

  const qiblaBearing = React.useMemo(
    () => calculateQiblaBearing(location.latitude, location.longitude),
    [location.latitude, location.longitude],
  )
  const distanceKm = React.useMemo(
    () => calculateDistanceToKaabaKm(location.latitude, location.longitude),
    [location.latitude, location.longitude],
  )
  const directionLabel = React.useMemo(() => getCompassDirectionLabel(qiblaBearing), [qiblaBearing])

  const angleDelta = deviceHeading !== null ? shortestAngleDelta(deviceHeading, qiblaBearing) : null
  const isAligned = angleDelta !== null && Math.abs(angleDelta) <= ALIGNMENT_TOLERANCE_DEG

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
      } else if (
        (event.absolute || rawEvent.type === "deviceorientationabsolute") &&
        typeof event.alpha === "number" &&
        Number.isFinite(event.alpha)
      ) {
        heading = (360 - event.alpha) % 360
      }

      if (heading === null) return
      heading = (heading + (window.screen.orientation?.angle ?? 0)) % 360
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
        setCompassActive(false)
        setCompassSupported(false)
      }
    }, 4000)

    return () => {
      window.clearTimeout(fallbackTimer)
      window.removeEventListener(eventName, handleOrientation, true)
    }
  }, [compassActive])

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
    setCompassSupported(null)
    setCompassActive(true)
  }
  const hint =
    angleDelta === null
      ? compassActive
        ? "جارٍ قراءة اتجاه الهاتف…"
        : "وجّه أعلى الهاتف نحو الشمال واتّبع السهم"
      : isAligned
        ? "أنت الآن باتجاه القبلة"
        : t("استدر") + " " + t(angleDelta > 0 ? "يمينًا" : "يسارًا") + " " + ar(Math.abs(angleDelta)) + "°"
  return (
    <section dir={dir} className={s.compass}>
      <header>
        <h2>
          <Compass size={24} />
          {t("اتجاه القبلة")}
        </h2>
        <span>
          <Route size={16} />
          {ar(Math.round(distanceKm))} {t("كم إلى مكة")}
        </span>
      </header>
      <PrayerPlacePicker />
      <div className={s.instrument} data-aligned={isAligned}>
        <svg
          viewBox="-160 -160 320 320"
          role="img"
          aria-label={t("اتجاه القبلة") + " " + ar(qiblaBearing) + " " + t("درجة من الشمال")}
        >
          <circle r="149" fill="#091d30" stroke="#e7c58b" strokeWidth=".9" />
          <circle r="145" fill="#132e46" stroke="#987e52" strokeWidth=".5" />
          <g transform={"rotate(" + -(deviceHeading ?? 0) + ")"}>
            {Array.from({ length: 120 }, (_, i) => (
              <path
                key={i}
                transform={"rotate(" + i * 3 + ")"}
                d={"M0 -141V" + (i % 10 === 0 ? -129 : i % 5 === 0 ? -133 : -137)}
                stroke={i % 5 ? "#8294a0" : "#ffdc98"}
                strokeWidth={i % 10 ? 1 : 2}
              />
            ))}
            {["ش", "ق", "ج", "غ"].map((letter, i) => (
              <text
                key={i}
                transform={"rotate(" + i * 90 + ") translate(0 -113) rotate(" + -i * 90 + ")"}
                y={5}
                textAnchor="middle"
                fill={i ? "white" : "#ffda90"}
                fontSize="17"
                fontWeight="bold"
              >
                {t(letter)}
              </text>
            ))}
            <circle r="97" fill="#0e263e" stroke="#b69863" strokeWidth=".6" />
            {[0, 45, 90, 135].map((a) => (
              <path
                key={a}
                transform={"rotate(" + a + ")"}
                d="M0 -95L13 0 0 95 -13 0Z"
                fill="#19374f"
                stroke="#375167"
                strokeWidth=".6"
              />
            ))}
            <g transform={"rotate(" + qiblaBearing + ")"}>
              <path d="M0 76L-13 0H13Z" fill="#f3ede0" />
              <path d="M0 76V0H13Z" fill="#93abbc" />
              <path d="M0 -99L-14 4 0 -3 14 4Z" fill="var(--gold)" />
              <path d="M0 -99V-3L14 4Z" fill="#b68b47" />
              <g transform={"translate(0 -115) rotate(" + ((deviceHeading ?? 0) - qiblaBearing) + ")"}>
                <circle r="16" fill="var(--gold)" />
                <path d="M-10 -7L1 -10 10 -6V8L-1 10 -10 7Z" fill="#132032" />
                <path d="M-1 -3L10 -6V8L-1 10Z" fill="#080f17" />
                <path d="M-10 -4L-1 -1 10 -3" stroke="#ffcf76" strokeWidth="2" fill="none" />
              </g>
            </g>
          </g>
          <circle r="10" stroke="var(--gold)" strokeWidth="3" fill="#11263a" />
          <circle r="4" fill="var(--gold)" />
          <path d="M-7 -159H7L0 -149Z" fill="var(--gold)" />
        </svg>
        <h3>
          <bdi>{ar(Math.round(qiblaBearing))}°</bdi> · {t(directionLabel)}
        </h3>
        <p>{t(hint)}</p>
        <button
          type="button"
          onClick={() => {
            if (compassActive) {
              setCompassActive(false)
              setDeviceHeading(null)
            } else void handleEnableCompass()
          }}
        >
          <Navigation size={18} />
          {compassActive
            ? t("إيقاف البوصلة الحية")
            : compassSupported === false
              ? t("إعادة تجربة البوصلة")
              : t("تشغيل البوصلة الحية")}
        </button>
        <small>
          {compassSupported === false
            ? t("لم تصل قراءة من الحساس. الزاوية المعروضة من الشمال الحقيقي.")
            : t("للدقة، ضع الهاتف أفقيًا بعيدًا عن المعادن والمغناطيس.")}
        </small>
      </div>
      {toast &&
        createPortal(
          <FloatingToast
            isVisible={!!toast}
            message={toast?.message ?? ""}
            variant={toast?.variant}
            onClose={() => setToast(null)}
          />,
          document.body,
        )}
    </section>
  )
}
