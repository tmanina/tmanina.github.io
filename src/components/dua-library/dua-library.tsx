"use client"

import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import {
  ArrowRight,
  BedDouble,
  BookOpen,
  Bookmark,
  Car,
  Check,
  CloudRain,
  Coins,
  Compass,
  Copy,
  HandHeart,
  Heart,
  HeartHandshake,
  HeartPulse,
  ImageDown,
  Landmark,
  Loader2,
  Moon,
  Pause,
  Play,
  Search,
  Shield,
  Sparkles,
  Users,
  Utensils,
  Volume2,
  type LucideIcon,
} from "lucide-react"
import { FloatingToast, type ToastVariant } from "@/components/floating-toast"
import { FloatingAudioPlayer } from "@/components/adhkar/floating-audio-player"
import { adhkarAudio, type AdhkarAudioState } from "@/lib/adhkar-audio"
import { useRadioContext } from "@/contexts/radio-context"
import { duaCategories, getDuaCategoryPlaylist } from "./dua-data"
import type { DuaCategory } from "./types"
import { shareTextAsImage } from "@/lib/share-image"

const FAV_KEY = "dua-favorites"
const ar = (n: number) => n.toLocaleString("ar-EG")

const DUA_ICON_MAP: Record<string, LucideIcon> = {
  "book-open": BookOpen,
  sparkles: Sparkles,
  "hands-praying": HandHeart,
  coins: Coins,
  compass: Compass,
  shield: Shield,
  "heart-pulse": HeartPulse,
  "people-simple": Users,
  "heart-handshake": HeartHandshake,
  mosque: Landmark,
  moon: Moon,
  bed: BedDouble,
  utensils: Utensils,
  car: Car,
  "cloud-rain": CloudRain,
  bookmark: Bookmark,
}

function getFavorites(): string[] {
  if (typeof window === "undefined") return []
  try {
    const raw = localStorage.getItem(FAV_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : []
  } catch {
    return []
  }
}

function toggleFavorite(id: string): string[] {
  const favs = getFavorites()
  const idx = favs.indexOf(id)
  const next = idx === -1 ? [...favs, id] : favs.filter((f) => f !== id)
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify(next))
  } catch {
    // ignore
  }
  return next
}

interface DuaLibraryProps {
  onBack?: () => void
}

export function DuaLibrary({ onBack }: DuaLibraryProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const urlCategory = searchParams.get("id")
  const [internalCategory, setInternalCategory] = React.useState<string | null>(null)
  const [audioState, setAudioState] = React.useState<AdhkarAudioState>(() => adhkarAudio.getState())
  const [toast, setToast] = React.useState<{ message: string; variant: ToastVariant } | null>(null)
  const { setActiveRadio } = useRadioContext()

  const selectedCategory = onBack ? internalCategory : urlCategory

  React.useEffect(() => {
    return adhkarAudio.subscribe(setAudioState)
  }, [])

  React.useEffect(() => {
    return () => {
      adhkarAudio.stop()
    }
  }, [])

  const handleCardClick = (catId: string) => {
    adhkarAudio.stop()
    if (onBack) {
      setInternalCategory(catId)
    } else {
      router.push(`?view=dua-library&id=${catId}`)
    }
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const handleBack = () => {
    adhkarAudio.stop()
    if (onBack) {
      setInternalCategory(null)
    } else {
      router.push("?view=dua-library")
    }
  }

  const handlePlayCategory = (cat: DuaCategory) => {
    const urls = getDuaCategoryPlaylist(cat)
    if (urls.length === 0) return
    setActiveRadio(null, false)
    adhkarAudio.playPlaylist({
      id: `dua-cat:${cat.id}`,
      title: cat.title,
      sectionLabel: "مكتبة الأدعية",
      urls,
      onError: (msg) => setToast({ message: msg, variant: "error" }),
    })
  }

  const category = selectedCategory
    ? duaCategories.find((c) => c.id === selectedCategory)
    : null

  return (
    <section dir="rtl" className="dua-page space-y-6 pb-8">
      {!selectedCategory ? (
        <>
          <div className="text-center">
            <h2 className="text-2xl font-extrabold gradient-text sm:text-3xl">مكتبة الأدعية</h2>
            <p className="mt-1.5 text-sm text-[hsl(var(--muted-foreground))] sm:text-base">
              أدعية مأثورة وموثّقة من القرآن الكريم والسنة وحصن المسلم — مكتوبة ومسموعة
            </p>
          </div>
          <DuaGrid
            categories={duaCategories}
            audioState={audioState}
            onCardClick={handleCardClick}
            onPlayCategory={handlePlayCategory}
          />
        </>
      ) : category ? (
        <DuaDetail
          category={category}
          audioState={audioState}
          onBack={handleBack}
          onPlayCategory={() => handlePlayCategory(category)}
        />
      ) : (
        <div className="rounded-3xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-8 text-center">
          <p className="font-bold text-[hsl(var(--foreground))]">القسم المطلوب غير موجود.</p>
          <button
            type="button"
            onClick={handleBack}
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-[var(--action)] px-5 py-2.5 text-sm font-bold text-white"
          >
            <ArrowRight className="size-4" />
            رجوع للأقسام
          </button>
        </div>
      )}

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

function DuaGrid({
  categories,
  audioState,
  onCardClick,
  onPlayCategory,
}: {
  categories: DuaCategory[]
  audioState: AdhkarAudioState
  onCardClick: (id: string) => void
  onPlayCategory: (cat: DuaCategory) => void
}) {
  const [favs, setFavs] = React.useState<string[]>([])
  const [showFavsOnly, setShowFavsOnly] = React.useState(false)
  const [query, setQuery] = React.useState("")

  React.useEffect(() => {
    setFavs(getFavorites())
  }, [])

  const normalized = query.trim().toLowerCase()

  const visible = React.useMemo(() => {
    return categories
      .map((cat) => {
        const filteredItems = cat.items.filter((item) => {
          const matchesFav = !showFavsOnly || favs.includes(item.id)
          const matchesQuery =
            !normalized ||
            cat.title.toLowerCase().includes(normalized) ||
            item.text.toLowerCase().includes(normalized) ||
            item.source.toLowerCase().includes(normalized) ||
            (item.reward?.toLowerCase().includes(normalized) ?? false)
          return matchesFav && matchesQuery
        })
        return { ...cat, items: filteredItems }
      })
      .filter((cat) => cat.items.length > 0)
  }, [categories, favs, showFavsOnly, normalized])

  const totalDuas = React.useMemo(
    () => categories.reduce((acc, c) => acc + c.items.length, 0),
    [categories]
  )

  return (
    <div className="space-y-4">
      {/* Search & Favorites Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] px-3.5 shadow-sm">
          <Search className="size-4 shrink-0 text-[hsl(var(--muted-foreground))]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`ابحث في ${ar(totalDuas)} دعاء و${ar(categories.length)} قسماً...`}
            aria-label="بحث في مكتبة الأدعية"
            className="h-11 w-full min-w-0 bg-transparent text-sm text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))] focus:outline-none sm:text-base"
          />
        </label>
        <button
          type="button"
          onClick={() => setShowFavsOnly((v) => !v)}
          aria-pressed={showFavsOnly}
          className={`inline-flex h-11 items-center gap-2 rounded-2xl border px-4 text-sm font-bold transition ${
            showFavsOnly
              ? "border-[hsl(var(--primary))] bg-[var(--action)] text-white dark:bg-[hsl(var(--primary))] dark:text-[#1c1608]"
              : "border-[hsl(var(--border))] bg-[hsl(var(--card))] text-[hsl(var(--foreground))] hover:bg-[var(--tint)]"
          }`}
        >
          <Heart className="size-4" fill={showFavsOnly ? "currentColor" : "none"} />
          <span>{showFavsOnly ? "عرض الكل" : `المفضلة (${ar(favs.length)})`}</span>
        </button>
      </div>

      {visible.length === 0 ? (
        <div className="rounded-3xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-8 text-center text-[hsl(var(--muted-foreground))]">
          <Heart className="mx-auto mb-3 size-9 opacity-40" />
          <p className="font-bold text-[hsl(var(--foreground))]">
            {showFavsOnly ? "لم تضف أدعية إلى المفضلة بعد" : "لا توجد نتائج مطابقة لبحثك"}
          </p>
          <p className="mt-1 text-sm">
            {showFavsOnly
              ? "افتح أي قسم واضغط على أيقونة القلب لحفظ أدعيتك المفضلة هنا."
              : "جرّب كلمة بحث أخرى أو امسح البحث لعرض جميع الأقسام."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((cat) => (
            <DuaCategoryCard
              key={cat.id}
              category={cat}
              audioState={audioState}
              onClick={() => onCardClick(cat.id)}
              onPlay={() => onPlayCategory(cat)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function DuaCategoryCard({
  category,
  audioState,
  onClick,
  onPlay,
}: {
  category: DuaCategory
  audioState: AdhkarAudioState
  onClick: () => void
  onPlay: () => void
}) {
  const Icon = DUA_ICON_MAP[category.icon] ?? BookOpen
  const hasAudio = getDuaCategoryPlaylist(category).length > 0
  const isActive = audioState.activeId === `dua-cat:${category.id}`
  const isPlaying = isActive && audioState.isPlaying
  const isLoading = isActive && audioState.isLoading

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onClick()
        }
      }}
      className={`group flex items-center justify-between gap-3.5 rounded-3xl border p-4 text-start shadow-sm transition-all duration-200 cursor-pointer ${
        isActive
          ? "border-[hsl(var(--primary))] bg-[var(--tint)]/45 shadow-md dark:bg-[hsl(var(--primary)/0.12)]"
          : "border-[hsl(var(--border))] bg-[hsl(var(--card))] hover:-translate-y-0.5 hover:border-[hsl(var(--primary)/0.45)] hover:shadow-md"
      }`}
    >
      <div className="flex min-w-0 items-center gap-3.5">
        <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[var(--tint)] text-[var(--ink)] transition-transform duration-200 group-hover:scale-105 dark:bg-[hsl(var(--primary)/0.16)] dark:text-[hsl(var(--primary))]">
          <Icon className="size-6" />
        </div>
        <div className="min-w-0">
          <h3 className="truncate text-base font-extrabold text-[hsl(var(--foreground))] sm:text-lg">
            {category.title}
          </h3>
          <p className="mt-1 text-xs font-semibold text-[hsl(var(--muted-foreground))]">
            {ar(category.items.length)} {category.items.length === 1 ? "دعاء" : "أدعية"}
            {hasAudio ? " • صوتي ونصي" : ""}
          </p>
        </div>
      </div>

      {hasAudio ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onPlay()
          }}
          title={isPlaying ? "إيقاف مؤقت" : `استماع لـ ${category.title}`}
          aria-label={isPlaying ? `إيقاف ${category.title}` : `تشغيل ${category.title} صوتياً`}
          className={`grid size-10 shrink-0 place-items-center rounded-full transition active:scale-95 ${
            isActive
              ? "bg-[var(--action)] text-white shadow-md dark:bg-[hsl(var(--primary))] dark:text-[#1c1608]"
              : "bg-[var(--tint)]/80 text-[var(--ink)] hover:bg-[var(--action)] hover:text-white dark:bg-[hsl(var(--primary)/0.16)] dark:text-[hsl(var(--primary))]"
          }`}
        >
          {isLoading ? (
            <Loader2 className="size-4 animate-spin" />
          ) : isPlaying ? (
            <Pause className="size-4" />
          ) : (
            <Play className="size-4 fill-current translate-x-[-1px]" />
          )}
        </button>
      ) : (
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--tint)]/70 text-[var(--ink)] transition group-hover:bg-[var(--action)] group-hover:text-white dark:bg-[hsl(var(--primary)/0.14)] dark:text-[hsl(var(--primary))]">
          <BookOpen className="size-4" />
        </span>
      )}
    </div>
  )
}

function DuaDetail({
  category,
  audioState,
  onBack,
  onPlayCategory,
}: {
  category: DuaCategory
  audioState: AdhkarAudioState
  onBack: () => void
  onPlayCategory: () => void
}) {
  const [favs, setFavs] = React.useState<string[]>([])
  const [copiedId, setCopiedId] = React.useState<string | null>(null)
  const [searchQuery, setSearchQuery] = React.useState("")
  const [toast, setToast] = React.useState<{ message: string; variant: ToastVariant } | null>(null)
  const { setActiveRadio } = useRadioContext()
  const Icon = DUA_ICON_MAP[category.icon] ?? BookOpen
  const hasCategoryAudio = getDuaCategoryPlaylist(category).length > 0
  const isCatAudioActive = audioState.activeId === `dua-cat:${category.id}`

  React.useEffect(() => {
    setFavs(getFavorites())
  }, [])

  const handleFav = (id: string) => {
    const next = toggleFavorite(id)
    setFavs(next)
    setToast({
      message: next.includes(id) ? "تمت إضافة الدعاء إلى المفضلة." : "تمت إزالة الدعاء من المفضلة.",
      variant: "success",
    })
  }

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(id)
      setToast({ message: "تم نسخ الدعاء.", variant: "success" })
      setTimeout(() => setCopiedId(null), 2000)
    } catch {
      setToast({ message: "تعذّر نسخ الدعاء.", variant: "error" })
    }
  }

  const handleShareImage = async (text: string, source: string) => {
    try {
      const result = await shareTextAsImage({
        title: category.title,
        text,
        source,
        filename: `${category.id}-dua.png`,
      })
      setToast({
        message: result === "shared" ? "تم فتح نافذة المشاركة." : "تم حفظ صورة الدعاء.",
        variant: "success",
      })
    } catch {
      setToast({ message: "تعذّرت مشاركة الدعاء كصورة.", variant: "error" })
    }
  }

  const handlePlaySingleDua = (itemId: string, idx: number, url: string) => {
    setActiveRadio(null, false)
    adhkarAudio.playSingle({
      id: `dua:${itemId}`,
      title: `${category.title} • دعاء ${ar(idx + 1)}/${ar(category.items.length)}`,
      sectionLabel: "مكتبة الأدعية",
      url,
      onError: (msg) => setToast({ message: msg, variant: "error" }),
    })
  }

  const filteredItems = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const indexed = category.items.map((item, idx) => ({ item, idx }))
    if (!q) return indexed
    return indexed.filter(
      ({ item }) =>
        item.text.toLowerCase().includes(q) ||
        item.source.toLowerCase().includes(q) ||
        (item.reward?.toLowerCase().includes(q) ?? false)
    )
  }, [category.items, searchQuery])

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <header className="overflow-hidden rounded-3xl border border-[hsl(var(--border))] bg-[var(--action)] p-5 text-white shadow-md dark:bg-gradient-to-l dark:from-[#2c2516] dark:to-[#1d180e] dark:text-[#f7e7c4]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              aria-label="رجوع للأقسام"
              className="grid size-11 shrink-0 place-items-center rounded-full border border-white/30 bg-white/15 transition hover:bg-white/25"
            >
              <ArrowRight className="size-5" />
            </button>
            <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/15 backdrop-blur-sm">
              <Icon className="size-6" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-xl font-extrabold sm:text-2xl">{category.title}</h2>
              <p className="text-sm opacity-90">
                {ar(category.items.length)} {category.items.length === 1 ? "دعاء موثّق" : "أدعية موثّقة"}
              </p>
            </div>
          </div>

          {hasCategoryAudio && (
            <button
              type="button"
              onClick={onPlayCategory}
              className="inline-flex min-h-10 items-center gap-2 rounded-full border border-white/35 bg-white/20 px-4 text-sm font-bold backdrop-blur-sm transition hover:bg-white/30 active:scale-95"
            >
              {isCatAudioActive && audioState.isLoading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : isCatAudioActive && audioState.isPlaying ? (
                <Pause className="size-4" />
              ) : (
                <Play className="size-4 fill-current" />
              )}
              <span>{isCatAudioActive && audioState.isPlaying ? "إيقاف مؤقت" : "استماع للقسم"}</span>
            </button>
          )}
        </div>
      </header>

      {/* Search within category */}
      {category.items.length > 3 && (
        <label className="flex items-center gap-2 rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] px-3.5 shadow-sm">
          <Search className="size-4 shrink-0 text-[hsl(var(--muted-foreground))]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`ابحث داخل ${category.title}...`}
            aria-label={`بحث داخل ${category.title}`}
            className="h-11 w-full bg-transparent text-sm text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))] focus:outline-none"
          />
        </label>
      )}

      {/* Dua Items */}
      <div className="space-y-4">
        {filteredItems.map(({ item, idx }) => {
          const isFav = favs.includes(item.id)
          const isCopied = copiedId === item.id
          const isItemAudioActive = audioState.activeId === `dua:${item.id}`
          const isItemAudioPlaying = isItemAudioActive && audioState.isPlaying
          const isItemAudioLoading = isItemAudioActive && audioState.isLoading

          return (
            <article
              key={item.id}
              className={`rounded-3xl border bg-[hsl(var(--card))] p-5 shadow-sm transition-colors ${
                isItemAudioActive
                  ? "border-[hsl(var(--primary))] ring-1 ring-[hsl(var(--primary)/0.3)]"
                  : "border-[hsl(var(--border))]"
              }`}
            >
              <p
                className="mb-4 whitespace-pre-line text-[1.45rem] leading-[2.05] text-[hsl(var(--foreground))] sm:text-[1.6rem]"
                style={{ fontFamily: "var(--font-amiri), Amiri, serif" }}
              >
                {item.text}
              </p>

              {item.reward && (
                <p className="mb-4 flex items-start gap-2 rounded-xl bg-[hsl(var(--primary)/0.07)] px-3 py-2 text-sm leading-7 text-[hsl(var(--primary))]">
                  <Sparkles className="mt-1.5 size-4 shrink-0" />
                  <span>{item.reward}</span>
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[hsl(var(--border))] pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--tint)] px-3 py-1 text-xs font-bold text-[var(--ink)] dark:bg-[hsl(var(--primary)/0.16)] dark:text-[hsl(var(--primary))]">
                    <Bookmark className="size-3.5" />
                    {item.source}
                  </span>

                  {item.audioUrl && (
                    <button
                      type="button"
                      onClick={() => handlePlaySingleDua(item.id, idx, item.audioUrl!)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition active:scale-95 ${
                        isItemAudioActive
                          ? "border-[hsl(var(--primary))] bg-[var(--tint)] text-[var(--ink)] dark:bg-[hsl(var(--primary)/0.2)] dark:text-[hsl(var(--primary))]"
                          : "border-[hsl(var(--border))] bg-[hsl(var(--background))] text-[hsl(var(--foreground))] hover:bg-[var(--tint)]"
                      }`}
                    >
                      {isItemAudioLoading ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : isItemAudioPlaying ? (
                        <Pause className="size-3.5" />
                      ) : (
                        <Volume2 className="size-3.5" />
                      )}
                      <span>{isItemAudioPlaying ? "إيقاف" : "استماع"}</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1 text-[hsl(var(--muted-foreground))]">
                  <button
                    type="button"
                    onClick={() => handleFav(item.id)}
                    className={`grid size-10 place-items-center rounded-full transition hover:bg-[var(--tint)] ${
                      isFav ? "text-rose-600 dark:text-rose-400" : "hover:text-rose-500"
                    }`}
                    title={isFav ? "إزالة من المفضلة" : "إضافة للمفضلة"}
                    aria-label={isFav ? "إزالة من المفضلة" : "إضافة إلى المفضلة"}
                  >
                    <Heart className="size-5" fill={isFav ? "currentColor" : "none"} />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleShareImage(item.text, item.source)}
                    className="grid size-10 place-items-center rounded-full transition hover:bg-[var(--tint)] hover:text-[hsl(var(--primary))]"
                    title="حفظ ومشاركة كصورة فاخرة"
                    aria-label="مشاركة الدعاء كصورة فاخرة"
                  >
                    <ImageDown className="size-5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopy(item.id, item.text)}
                    className="grid size-10 place-items-center rounded-full transition hover:bg-[var(--tint)] hover:text-[hsl(var(--foreground))]"
                    title="نسخ نص الدعاء"
                    aria-label="نسخ الدعاء"
                  >
                    {isCopied ? (
                      <Check className="size-5 text-emerald-500" />
                    ) : (
                      <Copy className="size-5" />
                    )}
                  </button>
                </div>
              </div>
            </article>
          )
        })}
      </div>

      <FloatingToast
        message={toast?.message || ""}
        variant={toast?.variant || "success"}
        isVisible={toast !== null}
        onClose={() => setToast(null)}
        autoCloseMs={3000}
      />
    </div>
  )
}
