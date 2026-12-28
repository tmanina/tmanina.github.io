"use client"

import {
  Bookmark,
  Search,
  Copy,
  Share2,
  BookOpen,
  Sparkles,
  CircleCheck,
  Sprout,
  ArrowRight,
} from "lucide-react"
import ed from "../library-edition.module.css"
import ui from "../reading.module.css"
import * as React from "react"
import { Button } from "@/components/ui/button"
import { EditionToast } from "../library-edition"
import { sunnahItems, sunnahCategories, normalizeArabic, SUNNAH_FAVS_KEY } from "./sunnah-data"
import type { SunnahCategory, SunnahItem } from "./sunnah-data"

const HEADER_HADITH =
  "«مَنْ سَنَّ فِي الْإِسْلَامِ سُنَّةً حَسَنَةً، فَعُمِلَ بِهَا بَعْدَهُ، كُتِبَ لَهُ مِثْلُ أَجْرِ مَنْ عَمِلَ بِهَا مِنْ غَيْرِ أَنْ يُنْقَصَ مِنْ أُجُورِهِمْ شَيْءٌ»"
const HEADER_SOURCE = "صحيح مسلم: 1017"

function readFavs(): string[] {
  try {
    const raw = localStorage.getItem(SUNNAH_FAVS_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : []
  } catch {
    return []
  }
}

function writeFavs(ids: string[]) {
  try {
    localStorage.setItem(SUNNAH_FAVS_KEY, JSON.stringify(ids))
  } catch {
    /* ignore quota / private mode */
  }
}

function buildShareText(item: SunnahItem): string {
  return [
    `سُنَّة: ${item.title}`,
    "",
    item.hadith,
    "",
    `المصدر: ${item.source}`,
    "",
    "من السنن المهجورة - تطبيق طمأنينة",
  ].join("\n")
}

export function SunnahPage({ onBack }: { onBack?: () => void }) {
  const [activeCategory, setActiveCategory] = React.useState<SunnahCategory>("all")
  const [query, setQuery] = React.useState("")
  const [favs, setFavs] = React.useState<string[]>([])
  const [toast, setToast] = React.useState<{ message: string; variant: "success" | "error" } | null>(null)

  React.useEffect(() => {
    setFavs(readFavs())
  }, [])

  const showToast = React.useCallback((message: string, variant: "success" | "error" = "success") => {
    setToast({ message, variant })
  }, [])

  const normalizedQuery = normalizeArabic(query)

  const categoryFiltered = React.useMemo(() => {
    if (activeCategory === "all") return sunnahItems
    if (activeCategory === "favs") return sunnahItems.filter((item) => favs.includes(item.id))
    return sunnahItems.filter((item) => item.category === activeCategory)
  }, [activeCategory, favs])

  const display = React.useMemo(() => {
    if (!normalizedQuery) return categoryFiltered
    return categoryFiltered.filter((item) => {
      const haystack = normalizeArabic(
        `${item.title} ${item.description} ${item.action} ${item.hadith} ${item.source} ${item.categoryAr}`,
      )
      return haystack.includes(normalizedQuery)
    })
  }, [categoryFiltered, normalizedQuery])

  const countFor = React.useCallback(
    (category: SunnahCategory): number => {
      if (category === "all") return sunnahItems.length
      if (category === "favs") return sunnahItems.filter((item) => favs.includes(item.id)).length
      return sunnahItems.filter((item) => item.category === category).length
    },
    [favs],
  )

  const toggleFav = React.useCallback(
    (item: SunnahItem) => {
      setFavs((prev) => {
        const next = prev.includes(item.id) ? prev.filter((id) => id !== item.id) : [...prev, item.id]
        writeFavs(next)
        showToast(
          next.includes(item.id)
            ? `تمت إضافة «${item.title}» إلى المفضلة`
            : `تمت إزالة «${item.title}» من المفضلة`,
        )
        return next
      })
    },
    [showToast],
  )

  const handleCopy = React.useCallback(
    async (item: SunnahItem) => {
      const text = `${item.title}\n\n${item.hadith}\n\nطريقة التطبيق: ${item.action}\n\nالمصدر: ${item.source}`
      try {
        await navigator.clipboard.writeText(text)
        showToast("تم نسخ السنة، يمكنك لصقها الآن")
      } catch {
        showToast("تعذر النسخ، حاول مرة أخرى", "error")
      }
    },
    [showToast],
  )

  const handleShare = React.useCallback(
    async (item: SunnahItem) => {
      const text = buildShareText(item)
      if (typeof navigator !== "undefined" && navigator.share) {
        try {
          await navigator.share({ title: item.title, text })
          return
        } catch (error) {
          if ((error as Error)?.name === "AbortError") return
        }
      }
      try {
        await navigator.clipboard.writeText(text)
        showToast("تعذرت المشاركة، تم نسخ النص بدلاً منها")
      } catch {
        showToast("تعذرت المشاركة والنسخ", "error")
      }
    },
    [showToast],
  )

  return (
    <div className={ed.edition} data-testid="sunnah-page">
      <header className={ed.hero}>
        <div className={ed.kicker}>
          <Sprout size={17} />
          {sunnahItems.length} سُنّة · {countFor("favs")} في المفضلة
        </div>
        <h2>السنن المهجورة واليومية</h2>
        <details className={ui.intro}>
          <summary>حديث في فضل إحياء السنن</summary>
          <blockquote>{HEADER_HADITH}</blockquote>
          <span>{HEADER_SOURCE}</span>
        </details>
      </header>
      <label className={ed.search}>
        <Search size={19} />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="ابحث في السنن"
          placeholder="ابحث بالعنوان أو نص الحديث"
          data-testid="sunnah-search"
        />
      </label>
      <div className={ui.categories} role="tablist" aria-label="تصنيفات السنن">
        {sunnahCategories.map((category) => (
          <button
            key={category.key}
            role="tab"
            aria-selected={activeCategory === category.key}
            data-testid={`sunnah-filter-${category.key}`}
            onClick={() => setActiveCategory(category.key)}
          >
            {category.key === "favs" && <Bookmark size={16} />}
            {category.label}
            <b data-testid={`sunnah-count-${category.key}`}>{countFor(category.key)}</b>
          </button>
        ))}
      </div>
      <div className={ui.between}>
        <h3>
          {normalizedQuery
            ? "نتائج البحث"
            : activeCategory === "all"
              ? "جميع السنن"
              : sunnahCategories.find((c) => c.key === activeCategory)?.label}
        </h3>
        <span className={ed.tag} aria-live="polite">
          {display.length} من {sunnahItems.length}
        </span>
      </div>
      {/* Cards */}
      {display.length === 0 ? (
        <div
          className="rounded-2xl border border-dashed border-border bg-card py-12 text-center text-muted-foreground"
          data-testid="sunnah-empty"
        >
          <Search className="mx-auto mb-3" />
          <p>
            {activeCategory === "favs" && !categoryFiltered.length
              ? "لم تضف أي سنة إلى المفضلة بعد"
              : "لا توجد نتائج مطابقة لهذا البحث"}
          </p>
        </div>
      ) : (
        <div className={ui.list}>
          {display.map((item) => (
            <SunnahCard
              key={item.id}
              item={item}
              isFav={favs.includes(item.id)}
              onToggleFav={() => toggleFav(item)}
              onCopy={() => handleCopy(item)}
              onShare={() => handleShare(item)}
            />
          ))}
        </div>
      )}

      {/* Back button */}
      {onBack && (
        <div className="flex justify-center">
          <Button onClick={onBack} variant="outline" className="rounded-full">
            <ArrowRight size={18} />
            رجوع للمكتبة
          </Button>
        </div>
      )}

      <EditionToast
        message={toast?.message ?? ""}
        variant={toast?.variant ?? "success"}
        isVisible={toast !== null}
        onClose={() => setToast(null)}
      />
    </div>
  )
}

function SunnahCard({
  item,
  isFav,
  onToggleFav,
  onCopy,
  onShare,
}: {
  item: SunnahItem
  isFav: boolean
  onToggleFav: () => void
  onCopy: () => void
  onShare: () => void
}) {
  return (
    <article className={ui.paper} data-testid="sunnah-item" data-id={item.id} data-category={item.category}>
      <div className={ui.between}>
        <span className={ed.tag}>
          <Sprout size={16} />
          {item.categoryAr}
        </span>
        <button
          onClick={onToggleFav}
          aria-pressed={isFav}
          aria-label={isFav ? "إزالة من المفضلة" : "إضافة إلى المفضلة"}
          data-testid="sunnah-fav-btn"
          className={ui.bookmark}
        >
          <Bookmark size={20} fill={isFav ? "currentColor" : "none"} />
        </button>
      </div>
      <h3 className={ui.title}>{item.title}</h3>
      <p className={ui.description}>{item.description}</p>
      <div className={ui.hint}>
        <h4>
          <CircleCheck />
          كيفية التطبيق
        </h4>
        {item.action}
      </div>
      <blockquote className={ui.quote}>{item.hadith}</blockquote>
      <p className={ui.source}>
        <BookOpen />
        {item.source}
      </p>
      {item.reward && (
        <p className={ui.notice}>
          <Sparkles />
          الأجر · {item.reward}
        </p>
      )}
      <div className={ui.actions}>
        <button onClick={onCopy} data-testid="sunnah-copy-btn">
          <Copy />
          نسخ
        </button>
        <button onClick={onShare} data-testid="sunnah-share-btn">
          <Share2 />
          مشاركة
        </button>
      </div>
    </article>
  )
}
