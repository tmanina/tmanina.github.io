"use client"

import ed from "./library-edition.module.css"
import ui from "./daily.module.css"
import { OpeningSetting } from "./opening-reminder"
import * as React from "react"
import {
  BellRing,BellOff,ChartNoAxesCombined,ShieldAlert,ChevronLeft,
  CalendarDays,
  CloudSun,
  Compass,
  ChevronDown,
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
import { isAndroidTest, reminderPermission } from "@/lib/android-test"
import {adjacentDay,prayerClock,prayerInstant,nightTimes} from "@/lib/prayer-night"
import styles from "./prayer-board.module.css"
import { openReminderSettings,reminderStatus,readExtras } from "@/lib/test-reminders"
import { syncPushRemindersWithServer } from "@/lib/web-push"
import { TestReminders } from "@/components/test-reminders"
import { FloatingToast } from "@/components/floating-toast"
import type { ToastVariant } from "@/components/floating-toast"
import { egyptCities, type City, type CityInfo } from "@/lib/egypt-prayer-cities"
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
  TAKBIR_PRAYER_META,
  TAKBIR_PRAYER_ORDER,
  type TakbirPrayerKey,
  type TakbirSettings,
} from "@/lib/prayer-takbir"

const PRAYER_CITY_STORAGE_KEY = "selectedPrayerCity"
const DEFAULT_CITY: City = "cairo"

const cityOptions = Object.entries(egyptCities) as Array<[City, CityInfo]>

interface PrayerTimesProps {
  openCenter?:boolean
  onReminderNavigate?: (tab: string) => void
  qiblaRef?: React.Ref<HTMLDivElement>
  onOpenQibla?: () => void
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

export function PrayerTimes({ openCenter,city, qiblaRef, onOpenQibla, onReminderNavigate }: PrayerTimesProps) {
  const [battery,setBattery]=React.useState(false)
  const [neighbor,setNeighbor]=React.useState<{key:string;times:PrayerTimings}>()
  const [scheduled,setScheduled]=React.useState<Awaited<ReturnType<typeof reminderStatus>>>()
  const refreshStatus=React.useCallback(()=>{
    void reminderStatus().then(setScheduled).catch(()=>setScheduled(undefined))
  },[])
  React.useEffect(()=>{stopTakbirAudio();setPlayingPreview(null)},[openCenter])
  React.useEffect(()=>{
    if(!isAndroidTest())return
    const check=()=>void reminderStatus().then(r=>setBattery(!!r?.restricted||!!r?.optimized)).catch(()=>{})
    check()
    window.addEventListener("focus",check)
    return ()=>window.removeEventListener("focus",check)
  },[])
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

  function syncWebPrayer() {
    if (document.documentElement.dataset.pushEnv !== "testing" || isAndroidTest() || !readExtras().webPrayer) return
    void syncPushRemindersWithServer().then(result => {
      if (!result.synced) showToast("لم تصل تغييرات مواقيت الصلاة لخادم TEST. أعد فتح التطبيق بالإنترنت.", "warning")
    })
  }

  const toggleTakbirEnabled = async (only?:TakbirPrayerKey) => {
    if (!takbirSettings.enabled && isAndroidTest() && await reminderPermission(true) !== "granted") {
      showToast("اسمح بالإشعارات لتفعيل تكبير الصلاة على أندرويد.", "warning")
      return
    }
    const next: TakbirSettings = { ...takbirSettings, enabled: !takbirSettings.enabled }
    if(only)next.prayers={fajr:false,dhuhr:false,asr:false,maghrib:false,isha:false,[only]:true}
    else if(next.enabled&&!Object.values(next.prayers).some(Boolean))next.prayers={fajr:true,dhuhr:true,asr:true,maghrib:true,isha:true}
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
    if(!Object.values(next.prayers).some(Boolean))next.enabled=false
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
    syncWebPrayer()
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
        const timings = await loadPrayerTimings(egyptDateKey, cityInfo, controller.signal)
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

  const { hour: currentHour, minute: currentMinute } = getEgyptClock(currentTime)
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
  const beforeDawn=nextPrayerIndex===0 && currentHour<12
  const tomorrow=nextPrayerIndex===0&&!beforeDawn
  const otherDay=adjacentDay(egyptDateKey,beforeDawn?-1:1)
  const key=selectedCity+otherDay
  React.useEffect(()=>{
    if (!prayerTimesData)return
    const controller=new AbortController()
    void loadPrayerTimings(otherDay,cityData,controller.signal).then(data=>{
      if(!controller.signal.aborted)setNeighbor({key,times:data})
    }).catch(()=>{})
    return ()=>controller.abort()
  },[key,otherDay,cityData,prayerTimesData])
  const other=neighbor?.key===key?neighbor.times:undefined
  const night=React.useMemo(()=>!other||!prayerTimesData?null:beforeDawn?
    nightTimes(otherDay,other.maghrib,prayerTimesData.fajr):
    nightTimes(egyptDateKey,prayerTimesData.maghrib,other.fajr),
    [other,prayerTimesData,beforeDawn,otherDay,egyptDateKey])
  const nextPrayer=upcomingPrayers[nextPrayerIndex]||{name:"غير متاح",time:"--:--"}
  const nextTime=tomorrow?other?.fajr:prayerTimesData?nextPrayer.time:undefined
  const seconds=nextTime?Math.max(0,Math.ceil((prayerInstant(tomorrow?otherDay:egyptDateKey,nextTime)-currentTime.getTime())/1000)):null
  const count=takbirSettings.enabled?TAKBIR_PRAYER_ORDER.filter(k=>takbirSettings.prayers[k]).length:0
  const deadline=scheduled?.nextAlarm
  const due=!!deadline&&deadline<=currentTime.getTime()
  React.useEffect(()=>{
    if(!openCenter||!isAndroidTest())return
    const timer=setTimeout(refreshStatus,due?1800:450)
    window.addEventListener("focus",refreshStatus)
    return ()=>{clearTimeout(timer);window.removeEventListener("focus",refreshStatus)}
  },[openCenter,takbirSettings,due,refreshStatus])
  const extras=openCenter&&isAndroidTest()?readExtras():null
  const nextAlert=openCenter&&count&&prayerTimesData ? [0,1].flatMap(offset=>{
    const values=offset?(beforeDawn?undefined:other):prayerTimesData
    if(!values)return []
    return TAKBIR_PRAYER_ORDER.filter(k=>takbirSettings.prayers[k]&&prayerInstant(adjacentDay(egyptDateKey,offset),values[k])>currentTime.getTime())
      .map(k=>(offset?"غدًا · ":"")+TAKBIR_PRAYER_META[k].name+" · "+prayerClock(values[k]))
  })[0]:null
  const navigate=(tab:string)=>onReminderNavigate?.(tab)
  return (
    <section dir="rtl" className="mx-auto w-full max-w-5xl space-y-4 pb-24 lg:pb-8">
      {!openCenter&&<>
      <div className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-bl from-[#416f98] to-[#193c60] p-4 text-white shadow-md sm:p-6 dark:from-[#362e20] dark:to-[#161512] dark:text-[#fff2d9]">
        <svg aria-hidden="true" viewBox="0 0 320 140" className="pointer-events-none absolute bottom-0 left-0 -z-10 w-full max-w-md text-white/[0.07] dark:text-[hsl(var(--primary)/0.09)]" fill="currentColor">
          <path d="M0 140V95h19V41l-3-5h4q-2-5 4-11 6 6 4 11h4l-3 5v54h15V82q-7-23 25-39l4-7 4 7q32 16 25 39v13h15V56l-3-5h4q-2-5 4-11 6 6 4 11h4l-3 5v39h14q-2-12 18-23 20 11 18 23h18v45Z" />
          <path d="M84 3a13 13 0 1 0 14 18A15 15 0 0 1 84 3M52 19l1 4 4 1-4 1-1 4-1-4-4-1 4-1ZM139 14l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z" />
        </svg>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 flex items-center gap-2 text-lg font-extrabold sm:text-2xl">
            مواقيت الصلاة
            {loading && <Loader2 className="size-4 animate-spin" aria-label="تحميل المواقيت" />}
          </h2>
          <time className="font-mono text-base font-bold tabular-nums sm:text-xl" dir="ltr">
            {isClient ? currentTime.toLocaleTimeString("en-GB", { timeZone: "Africa/Cairo", hour12: false }) : "--:--:--"}
          </time>
        </div>
        <p className="mt-1 text-sm text-white/85">
          {isClient && currentTime.toLocaleDateString("ar-EG-u-nu-latn", {
            timeZone: "Africa/Cairo", weekday: "long", day: "numeric", month: "long", year: "numeric",
          })}
        </p>
        <div className="my-4 flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <MapPin className="pointer-events-none absolute right-3 top-3.5 size-4" aria-hidden="true" />
            <select
              className="h-11 w-full appearance-none rounded-xl border border-white/25 bg-black/10 pl-7 pr-9 text-sm font-bold focus-visible:outline-white"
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
            <ChevronDown className="pointer-events-none absolute left-2 top-3.5 size-4" aria-hidden="true" />
          </div>
          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={detectingLocation}
            aria-label={detectingLocation ? "جارٍ تحديد الموقع" : "استخدم موقعي بإذن"}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-3 text-sm font-bold hover:bg-white/20"
          >
            {detectingLocation ? <Loader2 className="size-4 animate-spin" /> : <LocateFixed className="size-4" />}
            <span>موقعي</span>
          </button>
        </div>
        <div className={styles.countdown}>
          <div><span>الصلاة القادمة{tomorrow?" · غدًا":""}</span><div><strong>{loading?"…":nextPrayer.name}</strong> <bdi>{nextTime?prayerClock(nextTime):"—"}</bdi></div></div>
          <div><span>الوقت المتبقي</span><b dir="ltr">{seconds===null?"--:--:--":[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,"0")).join(":")}</b></div>
        </div>
          {timingsError && (
            <button type="button" onClick={() => setRetryToken((token) => token + 1)}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-3 text-sm font-bold text-[var(--ink)]">
              <RefreshCw className="size-4" aria-hidden="true" />
              إعادة تحميل المواقيت
            </button>
          )}
      </div>

      {battery&&<div className={styles.battery}><ShieldAlert size={24}/><span>قد يؤخّر توفير البطارية التنبيهات. افتح إعدادات طمأنينة واختر استخدام البطارية بلا قيود إن كان الخيار متاحًا.</span>
      <button onClick={()=>void openReminderSettings().catch(()=>showToast("افتح إعدادات التطبيق من الهاتف","warning"))}>الإعدادات</button></div>}
      <ul className={styles.board} aria-label="مواقيت اليوم">
       {prayerTimes.map(({name,time,Icon})=>{
        const key=TAKBIR_PRAYER_ORDER.find(k=>TAKBIR_PRAYER_META[k].name===name)
        const enabled=key&&takbirSettings.enabled&&takbirSettings.prayers[key]
        return <li key={name} aria-current={name===nextPrayer.name&&!tomorrow?"time":undefined}>
         <span><Icon size={18}/>{name}</span><bdi>{prayerClock(time)}</bdi>
         {key?<button aria-pressed={!!enabled} aria-label={"تنبيه تكبير "+name}
         onClick={()=>takbirSettings.enabled?toggleTakbirPrayer(key):void toggleTakbirEnabled(key)}>
         {enabled?<BellRing size={19}/>:<BellOff size={19}/>}</button>:<span title="الشروق ليس صلاة"><BellOff size={18}/></span>}
        </li>
       })}
       <li><span><Moon size={17}/>منتصف الليل</span><bdi>{prayerClock(night?.middle??"--:--")}</bdi></li>
       <li><span><Sparkles size={17}/>بداية الثلث الأخير</span><bdi>{prayerClock(night?.third??"--:--")}</bdi></li>
      </ul>
      <div className={styles.links}>
       <button onClick={()=>navigate("reminder-center")}><BellRing/>تذكيرات <b aria-label={count+" تنبيهات صلاة مفعلة"}>{count}</b><ChevronLeft/></button>
       <button onClick={()=>navigate("calendar")}><CalendarDays/>التقويم<ChevronLeft/></button>
       <button onClick={onOpenQibla}><Compass/>اتجاه القبلة<ChevronLeft/></button>
       <a href="https://www.google.com/maps/search/?api=1&query=mosques+near+me" target="_blank" rel="noopener noreferrer"><MapPin/>أقرب مسجد<ChevronLeft/></a>
       <button onClick={()=>navigate("calendar-graph")}><ChartNoAxesCombined/>مخطّط تغيّر المواقيت<ChevronLeft/></button>
      </div>
      </>}
      {openCenter&&<div className={ed.edition}><div className={ui.center}>
        <header className={ed.hero}>
          <div className={ed.kicker}><BellRing size={18}/>{egyptCities[selectedCity].name}</div>
          <div className="flex justify-between items-center gap-1">
            <h2>تذكيرات</h2>
            <button className={ui.soft} onClick={()=>navigate("prayer-times")}>المواقيت<ChevronLeft size={16}/></button>
          </div>
          <div className={ui.status}><span>الصلوات · {count} من 5</span>
          {extras&&<><span>الصلاة على النبي ﷺ · {extras.salawat?"كل "+extras.salawatMinutes+" دقيقة":"متوقفة"}</span><span>قيام الليل · {extras.night?prayerClock(extras.time):"متوقف"}</span></>}</div>
          <div className="mt-3 border-t border-white/20 pt-3">
           {deadline&&!due?<p className="font-bold">التنبيه التالي · {scheduled?.nextName} · {new Date(deadline).toLocaleTimeString("ar-EG-u-nu-latn",{hour:"numeric",minute:"2-digit",hour12:true})}</p>:<>
           <p className="font-bold">{nextAlert?"أقرب تكبير · "+nextAlert:count?"بانتظار مواقيت الصلاة":"اختر الصلوات التي تودّ سماع التكبير عندها"}</p></>}
          </div>
        </header>
      {isClient && document.documentElement.dataset.pushEnv === "testing" &&
       <details open className="group border rounded-3xl bg-card"><summary className="flex cursor-pointer justify-between items-center font-bold p-4">الصلاة على النبي ﷺ وقيام الليل<ChevronDown className="group-open:rotate-180"/></summary>
        <TestReminders onSaved={refreshStatus} notify={showToast} takbir={takbirSettings.enabled} /></details>}

      <details className="group rounded-3xl border bg-card">
      <summary className="flex cursor-pointer justify-between items-center font-bold p-4">تنبيهات الصلوات والتكبير<ChevronDown className="group-open:rotate-180"/></summary>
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
            aria-pressed={takbirSettings.enabled}
            onClick={()=>void toggleTakbirEnabled()}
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
                  aria-pressed={active}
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

      </details>
        <OpeningSetting/>
        <h3 className={ed.title}>تذكيرات أخرى</h3>
        <div className={ui.links}>
         <button onClick={()=>navigate("reminders")}><Sunrise/>الأذكار<ChevronLeft/></button>
         <button onClick={()=>navigate("khatma")}><Moon/>ورد الختمة<ChevronLeft/></button>
         <button onClick={()=>navigate("calendar-events")}><CalendarDays/>المناسبات الإسلامية<ChevronLeft/></button>
        </div>
        {isClient&&!isAndroidTest()&&document.documentElement.dataset.pushEnv==="testing"&&<p className="rounded-2xl bg-[var(--tint)] p-3 text-sm leading-6">الإرسال المجدول من خادم ويب TEST متوقف. للتذكيرات المحلية في الخلفية استخدم تطبيق أندرويد.</p>}
      </div></div>}
      {!openCenter&&<>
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
                ? currentTime.toLocaleDateString("ar-SA-u-ca-islamic-umalqura", {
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
          {onOpenQibla ? (
            <button
              type="button"
              onClick={onOpenQibla}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--action)] px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition hover:opacity-95 active:scale-95 dark:bg-[hsl(var(--primary))] dark:text-[#1c1608]"
            >
              <Compass className="size-3.5" aria-hidden="true" />
              <span>البوصلة الحية</span>
            </button>
          ) : (
            <span className="rounded-full bg-[var(--tint)] px-3 py-1 text-xs font-bold text-[var(--ink)] dark:bg-[hsl(var(--primary)/0.16)] dark:text-[hsl(var(--primary))]">
              {cityData.name}
            </span>
          )}
        </div>
      </div>

      </>}
      <FloatingToast
        message={toast?.message || ""}
        variant={toast?.variant || "info"}
        isVisible={toast !== null}
        onClose={() => setToast(null)}
      />
    </section>
  )
}
