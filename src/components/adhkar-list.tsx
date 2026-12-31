"use client"

import { useSectionLayout } from "./section-layout"
import { normalizeArabic } from "./quran-reader/mushaf-index"
import { useLanguage } from "@/components/language-provider"
import { returnToList, useBackStep } from "@/components/use-back-step"
import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import {
  Search, Settings, Bell,
  BedDouble,
  BookOpen,
  Car,
  ChevronDown,
  ChevronUp,
  Droplets,
  Heart,
  Home,
  Landmark,
  Loader2,
  Moon,
  MoonStar,
  Pause,
  Play,
  Shield,
  Sparkles,
  Star,
  Sun,
  Sunrise,
  Users,
  Utensils,
  Volume2,
  type LucideIcon,
} from "lucide-react"
import { AdhkarDisplay } from "./adhkar/adhkar-display"
import {
  ADHKAR_CATEGORIES,
  DAY_NIGHT_CATEGORIES,
  EXTRA_HISN_CATEGORIES,
  getAdhkarCategoryById,
  getCategoryAudioPlaylist,
  getHisnTopics,
  type AdhkarCategoryEntry,
} from "./adhkar/registry"
import { FloatingAudioPlayer } from "./adhkar/floating-audio-player"
import { adhkarAudio, type AdhkarAudioState } from "@/lib/adhkar-audio"
import { useRadioContext } from "@/contexts/radio-context"
import { FloatingToast, type ToastVariant } from "@/components/floating-toast"

const FAV_CATS_KEY = "tmanina_adhkar_fav_cats_v1"
const LAST_READ_KEY = "tmanina_adhkar_last_read_v1"
const DEFAULT_FAV_CATS = ["morning", "evening", "sleep"]

const ICON_MAP: Record<string, LucideIcon> = {
  sun: Sun,
  moon: Moon,
  bed: BedDouble,
  mosque: Landmark,
  sunrise: Sunrise,
  "moon-star": MoonStar,
  shield: Shield,
  sparkles: Sparkles,
  volume: Volume2,
  droplets: Droplets,
  home: Home,
  landmark: Landmark,
  utensils: Utensils,
  users: Users,
  car: Car,
  heart: Heart,
}

function getTodayDateString(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, "0")
  const d = String(now.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

function loadFavoriteCategories(): string[] {
  if (typeof window === "undefined") return DEFAULT_FAV_CATS
  try {
    const raw = window.localStorage.getItem(FAV_CATS_KEY)
    if (!raw) return DEFAULT_FAV_CATS
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : DEFAULT_FAV_CATS
  } catch {
    return DEFAULT_FAV_CATS
  }
}

function loadLastReadMap(): Record<string, string> {
  if (typeof window === "undefined") return {}
  const map: Record<string, string> = {}
  try {
    const raw = window.localStorage.getItem(LAST_READ_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === "object") {
        Object.assign(map, parsed)
      }
    }
    // Preserve backward compatibility with legacy morning/evening keys
    const legacyMorning = window.localStorage.getItem("lastMorningAdhkarRead")
    if (legacyMorning && !map.morning) map.morning = legacyMorning
    const legacyEvening = window.localStorage.getItem("lastEveningAdhkarRead")
    if (legacyEvening && !map.evening) map.evening = legacyEvening
  } catch {
    // ignore
  }
  return map
}

function recordCategoryRead(id: string) {
  if (typeof window === "undefined") return
  const today = getTodayDateString()
  try {
    const map = loadLastReadMap()
    map[id] = today
    window.localStorage.setItem(LAST_READ_KEY, JSON.stringify(map))
    if (id === "morning") window.localStorage.setItem("lastMorningAdhkarRead", today)
    if (id === "evening") window.localStorage.setItem("lastEveningAdhkarRead", today)
  } catch {
    // ignore
  }
}

const ar = (n: number) => n.toLocaleString("ar-EG")

interface AdhkarListProps {
  onBack?: () => void
  navigate?: (tab: string, id?: string) => void
}

export function AdhkarList({ onBack, navigate }: AdhkarListProps) {
  const { dir, t, language } = useLanguage()
  const { grid, switcher } = useSectionLayout("adhkar")
  const [search, setSearch] = React.useState("")
  const router = useRouter()
  const searchParams = useSearchParams()
  const urlCategory = searchParams.get("id")
  const [internalCategory, setInternalCategory] = React.useState<string | null>(null)
  const [favCats, setFavCats] = React.useState<string[]>(DEFAULT_FAV_CATS)
  const [lastReadMap, setLastReadMap] = React.useState<Record<string, string>>({})
  const [showAllDayNight, setShowAllDayNight] = React.useState(false)
  const [audioState, setAudioState] = React.useState<AdhkarAudioState>(() => adhkarAudio.getState())
  const [toast, setToast] = React.useState<{ message: string; variant: ToastVariant } | null>(null)
  const { setActiveRadio } = useRadioContext()

  const activeCategory = onBack ? internalCategory : urlCategory
  const today = getTodayDateString()

  React.useEffect(() => {
    setFavCats(loadFavoriteCategories())
    setLastReadMap(loadLastReadMap())
  }, [])

  React.useEffect(() => {
    return adhkarAudio.subscribeControls(setAudioState)
  }, [])

  React.useEffect(() => {
    if (activeCategory) {
      recordCategoryRead(activeCategory)
      setLastReadMap(loadLastReadMap())
    }
  }, [activeCategory])

  // Stop audio when navigating away from the Adhkar section entirely
  React.useEffect(() => {
    return () => {
      adhkarAudio.stop()
    }
  }, [])

  const handleCardClick = (catId: string) => {
    adhkarAudio.stop()
    recordCategoryRead(catId)
    setLastReadMap(loadLastReadMap())
    if (onBack) {
      setInternalCategory(catId)
    } else if (navigate) {
      navigate("adhkar-list", catId)
    } else {
      router.push(`?view=adhkar-list&id=${catId}`)
    }
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const handleBack = () => {
    adhkarAudio.stop()
    if (onBack) {
      setInternalCategory(null)
    } else {
      returnToList("adhkar-list", router)
    }
  }

  useBackStep(!!internalCategory, handleBack)

  const toggleFavoriteCategory = (e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    setFavCats((prev) => {
      const exists = prev.includes(id)
      const next = exists ? prev.filter((c) => c !== id) : [...prev, id]
      try {
        window.localStorage.setItem(FAV_CATS_KEY, JSON.stringify(next))
      } catch {
        // ignore
      }
      setToast({
        message: exists ? "تمت إزالة القسم من المفضلة." : "تمت إضافة القسم إلى المفضلة.",
        variant: "success",
      })
      return next
    })
  }

  const handlePlayCategory = (e: React.MouseEvent, entry: AdhkarCategoryEntry) => {
    e.stopPropagation()
    const playbackId = `category:${entry.id}`
    const urls = getCategoryAudioPlaylist(entry.config)
    setActiveRadio(null, false)
    adhkarAudio.playPlaylist({
      id: playbackId,
      title: entry.config.title,
      urls,
      onError: (msg) => setToast({ message: msg, variant: "error" }),
    })
  }

  const handleOpenReminders = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (navigate) {
      navigate("reminders")
    } else {
      router.push("?view=reminders")
    }
  }

  const selectedEntry = getAdhkarCategoryById(activeCategory)

  if (selectedEntry) {
    return (
      <AdhkarDisplay
        key={selectedEntry.id}
        config={selectedEntry.config}
        prefix={selectedEntry.id}
        onBack={handleBack}
      />
    )
  }

  const query = normalizeArabic(search).toLowerCase().trim()
  const matches = ({config}: AdhkarCategoryEntry) =>
    !query || normalizeArabic([config.title, t(config.title), config.subtitle, t(config.subtitle || "")].join(" ")).toLowerCase().includes(query)
  const favoriteEntries = ADHKAR_CATEGORIES.filter(entry => favCats.includes(entry.id) && matches(entry))
  const daily = DAY_NIGHT_CATEGORIES.filter(entry => !favCats.includes(entry.id) && matches(entry))
  const dayNightVisible = query || showAllDayNight ? daily : daily.slice(0, 6)
  const additional = EXTRA_HISN_CATEGORIES.filter(entry => !favCats.includes(entry.id) && matches(entry))
  const layout = grid ? "grid grid-cols-2 gap-2.5 md:grid-cols-3" : "grid grid-cols-1 gap-3"

  const renderCategoryCard = (entry: AdhkarCategoryEntry) => {
    const Icon = ICON_MAP[entry.config.icon] ?? Sparkles
    const isFav = favCats.includes(entry.id)
    const isReadToday = lastReadMap[entry.id] === today
    const playbackId = `category:${entry.id}`
    const isThisActive = audioState.activeId === playbackId
    const isThisPlaying = isThisActive && audioState.isPlaying
    const isThisLoading = isThisActive && audioState.isLoading
    const hasReminderShortcut = entry.id === "morning" || entry.id === "evening"

    const topics = getHisnTopics(entry.config)
    return (
      <div key={entry.id}
        className={`${grid ? "flex-col min-w-0 !px-2" : ""} group relative flex items-center gap-2 rounded-3xl border bg-[hsl(var(--card))] p-3 shadow-sm transition hover:shadow-md sm:p-4 ${isThisActive
          ? "border-[hsl(var(--primary))] ring-2 ring-[hsl(var(--primary)/0.12)]"
          : "border-[hsl(var(--border))] hover:border-[hsl(var(--primary)/0.35)]"}`}>
        <button type="button" onClick={() => handleCardClick(entry.id)}
          className={`${grid ? "w-full flex-col items-center text-center" : "items-start text-start"} flex min-w-0 flex-1 gap-2 after:absolute after:inset-0 after:rounded-3xl sm:gap-3`}>
          <span className={`grid size-11 shrink-0 place-items-center rounded-2xl sm:size-12 ${entry.id === "morning" ? "bg-amber-500/15 text-amber-700 dark:text-amber-300" : entry.id === "evening" ? "bg-violet-500/10 text-violet-700 dark:text-violet-300" : "bg-[var(--tint)] text-primary"}`}>
            <Icon className="size-5 sm:size-6" />
          </span>
          <span className={`flex min-w-0 flex-col gap-1 ${grid ? "items-center [&>span:last-child]:justify-center" : ""}`}>
            <span className="text-base font-extrabold leading-7 text-[hsl(var(--foreground))] sm:text-lg">{t(entry.config.title)}</span>
            {!grid && entry.config.subtitle && <span className="text-[13px] font-semibold leading-5 text-muted-foreground">{t(entry.config.subtitle)}</span>}
            <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs font-bold leading-5 text-[hsl(var(--primary))]">
              <Volume2 size={14} />
              {ar(entry.config.data.length)} {entry.config.data.length === 1 ? t("ذكر") : t("ذكراً")}
              {topics.length > 1 && <span>· {topics.length === 2 ? t("بابان") : ar(topics.length) + " أبواب"}</span>}
              {isReadToday && <span>{t("· فُتح اليوم")}</span>}
            </span>
          </span>
        </button>
        <div className={grid ? "relative flex w-full flex-wrap items-center justify-center border-t border-border pt-1 [&>button]:max-w-[33%]" : "relative grid shrink-0 grid-cols-2 place-items-center"}>
          {hasReminderShortcut ? (
            <button
              type="button"
              onClick={handleOpenReminders}
              title={t("تنبيهات الأذكار")}
              aria-label={language === "en" ? "Reminder for " + t(entry.config.title) : `تنبيه ${entry.config.title}`}
              className="grid size-9 place-items-center rounded-full text-[hsl(var(--muted-foreground))] transition hover:bg-[var(--tint)] hover:text-[hsl(var(--primary))]"
            >
              <Bell className="size-4" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={(e) => toggleFavoriteCategory(e, entry.id)}
            title={isFav ? t("إزالة من المفضلة") : t("تثبيت في المفضلة")}
            aria-label={language === "en" ? (isFav ? "Unpin " : "Pin ") + t(entry.config.title) : isFav ? `إزالة ${entry.config.title} من المفضلة` : `إضافة ${entry.config.title} للمفضلة`}
            aria-pressed={isFav}
            className={`grid size-9 place-items-center rounded-full transition hover:bg-[var(--tint)] ${hasReminderShortcut ? "" : "col-span-2"} ${
              isFav
                ? "text-amber-500 dark:text-amber-400"
                : "text-[hsl(var(--muted-foreground))] hover:text-amber-500"
            }`}
          >
            <Star className="size-4" fill={isFav ? "currentColor" : "none"} />
          </button>
          <button
            type="button"
            onClick={(e) => handlePlayCategory(e, entry)}
            title={isThisPlaying ? t("إيقاف مؤقت") : `استماع إلى ${entry.config.title}`}
            aria-label={language === "en" ? (isThisPlaying ? "Stop " : "Play ") + t(entry.config.title) : isThisPlaying ? `إيقاف ${entry.config.title}` : `تشغيل ${entry.config.title} صوتياً`}
            className={`col-span-2 row-start-1 grid size-11 place-items-center rounded-full transition-all active:scale-95 ${
              isThisActive
                ? "bg-[var(--action)] text-white shadow-md dark:bg-[hsl(var(--primary))] dark:text-[#1c1608]"
                : "bg-[var(--tint)] text-[var(--ink)] hover:bg-[var(--action)] hover:text-white dark:bg-[hsl(var(--primary)/0.18)] dark:text-[hsl(var(--primary))] dark:hover:bg-[hsl(var(--primary))] dark:hover:text-[#1c1608]"
            }`}
          >
            {isThisLoading ? (
              <Loader2 className="size-5 animate-spin" />
            ) : isThisPlaying ? (
              <Pause className="size-5" />
            ) : (
              <Play className="size-5 fill-current translate-x-[-1px]" />
            )}
          </button>
        </div>
      </div>
    )
  }

  return (
    <section dir={dir} className={`-mx-2 space-y-6 sm:mx-0 ${audioState.activeId ? "pb-60" : "pb-8"}`}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-2xl font-extrabold">{t("أذكاري")}</h2>
        {navigate && <button type="button" aria-label={t("الإعدادات")} onClick={() => navigate("settings")}
          className="grid size-11 place-items-center rounded-2xl border border-border bg-card"><Settings size={21}/></button>}
      </div>
      <div className="flex items-center gap-2">
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-2xl border border-border bg-card px-3">
          <Search size={18} className="shrink-0 text-muted-foreground" />
          <input type="search" className="h-12 min-w-0 flex-1 bg-transparent text-sm" value={search}
            onChange={event => setSearch(event.target.value)} aria-label={t("ابحث في الأذكار")} placeholder={t("ابحث في الأذكار")} />
        </label>
        {switcher}
      </div>
      {!favoriteEntries.length && !daily.length && !additional.length && <p role="status">{t("لا توجد نتائج في هذا القسم")}</p>}
      {/* Favorites Section */}
      {favoriteEntries.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="flex items-center gap-2 text-base font-extrabold text-[hsl(var(--foreground))] sm:text-lg">
              <Star className="size-4 text-amber-500 fill-current" />
              {t("المفضلة")}
            </h3>
            <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))]">
              {ar(favoriteEntries.length)}
            </span>
          </div>
          <div className={layout}>
            {favoriteEntries.map(renderCategoryCard)}
          </div>
        </div>
      )}

      {daily.length > 0 && <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h3 className="flex items-center gap-2 text-base font-extrabold text-[hsl(var(--foreground))] sm:text-lg">
            <Sun className="size-4 text-[hsl(var(--primary))]" />
            {t("أذكار اليوم والليلة")}
          </h3>
          {!query && daily.length > 6 && <button
            type="button" aria-expanded={showAllDayNight}
            onClick={() => setShowAllDayNight((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-full border border-[hsl(var(--border))] bg-[hsl(var(--card))] px-3 py-1 text-xs font-bold text-[hsl(var(--primary))] transition hover:bg-[var(--tint)]"
          >
            {showAllDayNight ? (
              <>
                {t("عرض أقل")}
                <ChevronUp className="size-3.5" />
              </>
            ) : (
              <>
                {t("عرض الكل")} ({ar(daily.length)})
                <ChevronDown className="size-3.5" />
              </>
            )}
          </button>}
        </div>

        <div className={layout}>
          {dayNightVisible.map(renderCategoryCard)}
        </div>
      </div>}

      {additional.length > 0 && <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h3 className="flex items-center gap-2 text-base font-extrabold text-[hsl(var(--foreground))] sm:text-lg">
            <BookOpen className="size-4 text-[hsl(var(--primary))]" />
            {t("من حصن المسلم")}
          </h3>
          <span className="text-xs font-semibold text-[hsl(var(--muted-foreground))]">
            {ar(additional.length)}
          </span>
        </div>

        <div className={layout}>
          {additional.map(renderCategoryCard)}
        </div>
      </div>}

      {/* Draggable Floating Audio Player */}
      <FloatingAudioPlayer />

      <FloatingToast
        message={toast?.message || ""}
        variant={toast?.variant || "success"}
        isVisible={toast !== null}
        onClose={() => setToast(null)}
        autoCloseMs={3000}
      />
    </section>
  )
}
