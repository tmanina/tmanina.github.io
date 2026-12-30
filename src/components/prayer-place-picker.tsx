"use client"

import { useLanguage } from "@/components/language-provider"
import { useEffect, useRef, useState } from "react"
import { Check, ChevronDown, Globe2, LocateFixed, MapPin, Search, Loader2, Settings } from "lucide-react"
import { createPortal } from "react-dom"
import { FloatingToast } from "./floating-toast"
import { usePrayerPlace } from "./use-prayer-place"
import { isAndroidTest } from "@/lib/android-test"
import { egyptCities, type City } from "@/lib/egypt-prayer-cities"
import { resolvePlace, saveQiblaLocation, type PrayerPlace } from "@/lib/qibla"
import { nearestPlace, localPlaces, onlinePlaces } from "@/lib/place-search"
import { readExtras } from "@/lib/test-reminders"
import { syncPushRemindersWithServer } from "@/lib/web-push"
import s from "./prayer-place.module.css"

type Fix = { latitude: number; longitude: number; accuracy: number }
type Device = {
  current(): Promise<Fix>
  cancel(): Promise<void>
  settings(input: { app: boolean }): Promise<void>
}
function device() {
  return (window as Window & { Capacitor?: { Plugins?: { PrayerLocation?: Device } } }).Capacitor?.Plugins
    ?.PrayerLocation
}

function locate(): Promise<Fix> {
  const plugin = device()
  if (plugin?.current) return plugin.current()
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(Error("unavailable"))
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(pos.coords),
      (err) => reject(Error(err.code === 1 ? "denied" : "unavailable")),
      { enableHighAccuracy: true, timeout: 18000, maximumAge: 60000 },
    )
  })
}

export function PrayerPlacePicker() {
  const { dir, t } = useLanguage()
  const place = usePrayerPlace()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [local, setLocal] = useState<PrayerPlace[]>([])
  const [remote, setRemote] = useState<PrayerPlace[]>()
  const [gps, setGps] = useState(false)
  const [searching, setSearching] = useState(false)
  const [issue, setIssue] = useState("")
  const [notice, setNotice] = useState("")
  const request = useRef<AbortController | undefined>(undefined)
  const tracking = useRef(false)

  useEffect(
    () => () => {
      request.current?.abort()
      if (tracking.current)
        void device()
          ?.cancel?.()
          .catch(() => {})
      tracking.current = false
    },
    [],
  )

  useEffect(() => {
    if (!open || query.trim().length < 2) return
    let active = true
    const id = setTimeout(() => {
      localPlaces(query)
        .then((rows) => {
          if (active) setLocal(rows)
        })
        .catch(() => {
          if (active) setNotice("تعذّر فتح الدليل المحلي. جرّب البحث عبر الإنترنت.")
        })
    }, 200)
    return () => {
      active = false
      clearTimeout(id)
    }
  }, [open, query])

  function change(value: string) {
    const previous = request.current
    request.current = undefined
    previous?.abort()
    setSearching(false)
    setLocal([])
    setRemote(undefined)
    setQuery(value)
  }
  function select(next: PrayerPlace) {
    try {
      saveQiblaLocation(next)
    } catch {
      setNotice("تعذّر حفظ الموقع على الجهاز.")
      return
    }
    change("")
    setOpen(false)
    setIssue("")
    setNotice("تم تحديث القبلة والمواقيت · " + next.label)
    if (
      !isAndroidTest() &&
      readExtras().webPrayer &&
      document.documentElement.dataset.pushEnv === "testing"
    ) {
      void syncPushRemindersWithServer()
        .then((r) => {
          if (!r.synced) setNotice("تعذّرت مزامنة التنبيهات. أعد المحاولة مع اتصال بالإنترنت.")
        })
        .catch(() => setNotice("تعذّرت مزامنة التنبيهات."))
    }
  }

  async function gpsFix() {
    if (tracking.current) return
    tracking.current = true
    setGps(true)
    setIssue("")
    setOpen(false)
    change("")
    try {
      const fix = await locate()
      const next = await nearestPlace(fix.latitude, fix.longitude, fix.accuracy)
      if (tracking.current) select(next)
    } catch (err) {
      if (tracking.current) setIssue((err as Error).message || "unavailable")
    } finally {
      tracking.current = false
      setGps(false)
    }
  }

  async function search() {
    if (query.trim().length < 2 || searching) return
    const controller = new AbortController()
    request.current = controller
    setSearching(true)
    const timeout = setTimeout(() => controller.abort(), 10000)
    try {
      const rows = await onlinePlaces(query, controller.signal)
      if (!controller.signal.aborted) setRemote(rows)
    } catch {
      if (request.current === controller) setNotice("البحث عبر الإنترنت غير متاح الآن. استخدم الدليل المحلي.")
    } finally {
      clearTimeout(timeout)
      if (request.current === controller) setSearching(false)
    }
  }

  return (
    <div className={s.picker} dir={dir}>
      <div className={s.line}>
        <button
          type="button"
          className={s.place}
          onClick={() => {
            setOpen(!open)
            change("")
          }}
          disabled={gps}
          aria-expanded={open}
          aria-label={t("تغيير الموقع،") + " " + place.label}
        >
          <MapPin size={19} />
          <span>
            <strong>{t(place.label)}</strong>
            <small>
              {place.source === "gps"
                ? t("قرب موقعك")
                : !place.updatedAt && place.cityKey === "cairo"
                  ? t("الموقع الافتراضي")
                  : t("الموقع المختار")}{" "}
              · <bdi>{place.timeZone}</bdi>
            </small>
          </span>
          <ChevronDown size={17} />
        </button>
        <button type="button" className={s.gps} disabled={gps} onClick={gpsFix}>
          {gps ? <Loader2 className="animate-spin" size={19} /> : <LocateFixed size={19} />}
          {gps ? t("جارٍ التحديد") : t("موقعي GPS")}
        </button>
      </div>
      {place.source === "gps" && !!place.accuracy && (
        <small>{t("دقة الموقع ±")}{place.accuracy.toLocaleString("ar-EG")} {t("م · الحساب بإحداثياتك")}</small>
      )}
      {issue && (
        <div className={s.help}>
          {issue === "denied"
            ? t("اسمح بالموقع أثناء استخدام التطبيق أو ابحث عن مدينتك.")
            : issue === "disabled"
              ? t("الموقع مغلق. فعّله من الإعدادات ثم اضغط «موقعي GPS».")
              : t("تعذّر تحديد الموقع. تأكّد من تشغيل الموقع أو اختر مدينتك يدويًا.")}
          {device()?.settings && (
            <button
              type="button"
              onClick={() =>
                void device()
                  ?.settings({ app: issue === "denied" })
                  .catch(() => setNotice("افتح إعدادات الموقع من الهاتف."))
              }
            >
              <Settings size={16} />
              {t("فتح الإعدادات")}
            </button>
          )}
        </div>
      )}
      <button
        type="button"
        className={s.searchToggle}
        disabled={gps}
        onClick={() => {
          setOpen(!open)
          change("")
        }}
        aria-expanded={open}
      >
        <Search size={16} />
        {open ? t("إغلاق البحث") : t("البحث عن مدينة حول العالم")}
      </button>
      {open && (
        <div className={s.panel}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void search()
            }}
          >
            <input
              autoFocus
              maxLength={75}
              aria-label={t("اسم المدينة")}
              placeholder={t("مثلاً برلين أو London")}
              value={query}
              onChange={(e) => change(e.target.value)}
            />
            <button type="submit" disabled={searching || query.trim().length < 2}>
              {searching ? <Loader2 className="animate-spin" size={16} /> : <Globe2 size={16} />}{t("بحث أونلاين")}
            </button>
          </form>
          <small>{t("اكتب للبحث محليًا. البحث أونلاين يرسل اسم المدينة إلى Open-Meteo.")}</small>
          <div className={s.results}>
            {query.trim().length >= 2 && !(remote ?? local).length && !searching && (
              <p>{t("لا توجد نتائج هنا. جرّب اسمًا آخر أو البحث أونلاين.")}</p>
            )}
            {(remote ?? local).map((row, i) => (
              <button type="button" key={i} onClick={() => select(row)}>
                <MapPin size={17} />
                <span>{row.label}</span>
                <bdi>{row.timeZone}</bdi>
              </button>
            ))}
            {!query &&
              (Object.keys(egyptCities) as City[]).map((key) => (
                <button type="button" key={key} onClick={() => select(resolvePlace(key))}>
                  {place.cityKey === key ? <Check size={18} /> : <MapPin size={16} />}
                  {egyptCities[key].name}، مصر
                </button>
              ))}
          </div>
          <small>
            دليل المدن من{" "}
            <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">
              GeoNames
            </a>{" "}
            ·{" "}
            <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
              CC BY 4.0
            </a>{" "}
            ·{" "}
            <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
              Open-Meteo
            </a>
          </small>
        </div>
      )}
      {notice &&
        createPortal(
          <FloatingToast message={t(notice)} isVisible={!!notice} onClose={() => setNotice("")} />,
          document.body,
        )}
    </div>
  )
}
