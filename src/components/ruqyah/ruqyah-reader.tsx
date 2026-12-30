"use client"

import { openShare } from "@/lib/share-card"

import * as React from "react"
import { EditionToast } from "../library-edition"
import { type ToastVariant } from "@/components/floating-toast"
import { RotateCcw, Copy, Share2, BookOpen, Check, Plus, ArrowDown, Bookmark } from "lucide-react"
import ed from "../library-edition.module.css"
import ui from "../reading.module.css"
import styles from "./ruqyah-reader.module.css"
import {
  RUQYAH_DUA_COUNT,
  RUQYAH_ITEMS,
  RUQYAH_QURAN_COUNT,
  RUQYAH_TOTAL_COUNT,
  type RuqyahItem,
} from "./ruqyah-data"

type CategoryFilter = "all" | "quran" | "dua" | "completed"
type FontSizeLevel = "small" | "medium" | "large"

const STORAGE_KEY = "tmanina_ruqyah_counts_v1"

const FONT_SIZE_CLASSES: Record<FontSizeLevel, string> = {
  small: "text-lg",
  medium: "text-xl",
  large: "text-2xl",
}

function sanitizeCounts(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {}
  const validIds = new Set(RUQYAH_ITEMS.map((item) => item.id))
  const result: Record<string, number> = {}
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (validIds.has(id) && typeof value === "number" && Number.isFinite(value) && value >= 0) {
      result[id] = Math.floor(value)
    }
  }
  return result
}

function loadStoredCounts(): Record<string, number> {
  if (typeof window === "undefined") return {}
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    return sanitizeCounts(JSON.parse(raw))
  } catch {
    return {}
  }
}

function buildShareText(item: RuqyahItem): string {
  return `${item.title}\n\n${item.text}\n\nالمصدر: ${item.source}`
}

const shortSurahs = ["سورة الإخلاص", "سورة الفلق", "سورة الناس"]

function QuranPassages({ item }: { item: RuqyahItem }) {
  return item.text.split(/\n\n/).map((paragraph, index) => {
    const reference = paragraph.match(/\s+\[([^\]]+)\]$/)
    const heading = item.id === "quran-ikhlas-muawwidhatayn" ? shortSurahs[index] : reference?.[1]
    // Preserve partial quotations and keep their references separate from numbered verses.
    let passage = reference ? paragraph.slice(0, reference.index) : paragraph
    if (passage.startsWith("﴿") && passage.endsWith("﴾")) passage = passage.slice(1, -1)
    return (
      <section key={index} className={styles.passage}>
        {heading && <h4 className={styles.divider}>{heading}</h4>}
        <p className={styles.ayat}>
          {passage.split(/(﴿[٠-٩0-9]+﴾)/).map((part, i) => {
            if (i % 2 === 0) return part.trimEnd()
            // KFGQPC Hafs shapes the digits into one ornament, including multi-digit numbers.
            const number = part.slice(1, -1)
            return (
              <React.Fragment key={i}>
                {"\u00a0"}
                <span className={styles.end} aria-label={`الآية ${number}`}>
                  {number}
                </span>
              </React.Fragment>
            )
          })}
        </p>
      </section>
    )
  })
}

export function RuqyahReader() {
  const [counts, setCounts] = React.useState<Record<string, number>>(loadStoredCounts)
  const [filter, setFilter] = React.useState<CategoryFilter>("all")
  const [fontSize, setFontSize] = React.useState<FontSizeLevel>("medium")
  const [toast, setToast] = React.useState<{ message: string; variant: ToastVariant } | null>(null)

  const showToast = React.useCallback((message: string, variant: ToastVariant) => {
    setToast({ message, variant })
  }, [])

  React.useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(counts))
    } catch {
      // التخزين المحلي قد يكون محجوبًا أو ممتلئًا؛ نتجاهل بهدوء
    }
  }, [counts])

  const completedIds = React.useMemo(
    () =>
      new Set(
        RUQYAH_ITEMS.filter((item) => (counts[item.id] ?? 0) >= item.targetCount).map(
          (item) => item.id,
        ),
      ),
    [counts],
  )

  const filteredItems = React.useMemo(() => {
    if (filter === "quran") return RUQYAH_ITEMS.filter((item) => item.category === "quran")
    if (filter === "dua") return RUQYAH_ITEMS.filter((item) => item.category === "dua")
    if (filter === "completed") return RUQYAH_ITEMS.filter((item) => completedIds.has(item.id))
    return RUQYAH_ITEMS
  }, [filter, completedIds])

  const completedCount = completedIds.size
  const progressPercent = Math.round((completedCount / RUQYAH_TOTAL_COUNT) * 100)

  const increment = (item: RuqyahItem) => {
    const current = counts[item.id] ?? 0
    if (current >= item.targetCount) return
    const next = current + 1
    setCounts((prev) => ({ ...prev, [item.id]: next }))
    if (next === item.targetCount) {
      showToast(`اكتمل عدّاد: ${item.title}`, "success")
    }
  }

  const resetItem = (item: RuqyahItem) => {
    setCounts((prev) => ({ ...prev, [item.id]: 0 }))
  }

  const resetAll = () => {
    setCounts({})
    showToast("تمت إعادة ضبط جميع العدادات", "info")
  }

  const copyItem = async (item: RuqyahItem) => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("clipboard unavailable")
      await navigator.clipboard.writeText(buildShareText(item))
      showToast("تم نسخ النص مع المصدر", "success")
    } catch {
      showToast("تعذر النسخ، حاول مرة أخرى", "error")
    }
  }

  const shareItem = (item: RuqyahItem) =>
    openShare({
      title: item.title,
      text: item.text,
      source: item.source,
      copyText: buildShareText(item),
    })

  const filterTabs: Array<{ id: CategoryFilter; label: string; badge: number }> = [
    { id: "all", label: "الكل", badge: RUQYAH_TOTAL_COUNT },
    { id: "quran", label: "آيات قرآنية", badge: RUQYAH_QURAN_COUNT },
    { id: "dua", label: "أدعية نبوية", badge: RUQYAH_DUA_COUNT },
    { id: "completed", label: "المكتملة", badge: completedCount },
  ]

  const nextReading = filteredItems.find((item) => !completedIds.has(item.id))
  const nextRef = React.useRef<HTMLElement>(null)
  const jump = () => {
    nextRef.current?.focus({ preventScroll: true })
    nextRef.current?.scrollIntoView({ block: "start" })
  }
  return (
    <div className={ui.stack} data-testid="ruqyah-reader">
      <section className={ui.paper}>
        <div className={ui.between}>
          <h3>
            <Bookmark />
            تقدّم القراءة
          </h3>
          <b dir="ltr" data-testid="ruqyah-progress-label">
            {completedCount} / {RUQYAH_TOTAL_COUNT} ({progressPercent}%)
          </b>
        </div>
        <div className={ui.track}>
          <div data-testid="ruqyah-progress-bar" style={{ width: progressPercent + "%" }} />
        </div>
        <div className={ui.between}>
          <div className={ui.sizes} role="group" aria-label="حجم الخط">
            {(["small", "medium", "large"] as const).map((level, i) => (
              <button
                key={level}
                aria-label={["تصغير الخط", "حجم خط متوسط", "تكبير الخط"][i]}
                aria-pressed={fontSize === level}
                onClick={() => setFontSize(level)}
                style={{ fontSize: 16 + i * 4 }}
              >
                ع
              </button>
            ))}
          </div>
          <button
            className={ui.reset}
            onClick={resetAll}
            disabled={!Object.values(counts).some(Boolean)}
          >
            <RotateCcw size={15} />
            إعادة ضبط الكل
          </button>
        </div>
        {nextReading && Object.values(counts).some(Boolean) && (
          <button className={ui.resume} onClick={jump}>
            <ArrowDown size={17} />
            متابعة القراءة · {nextReading.title}
          </button>
        )}
      </section>
      <div className={ui.filters} role="group" aria-label="تصفية حسب التصنيف">
        {filterTabs.map((tab) => (
          <button
            key={tab.id}
            data-testid={`ruqyah-filter-${tab.id}`}
            aria-pressed={filter === tab.id}
            onClick={() => setFilter(tab.id)}
          >
            {tab.label}
            <b>{tab.badge}</b>
          </button>
        ))}
      </div>
      {!filteredItems.length && (
        <p data-testid="ruqyah-empty" className={ui.empty}>
          لم تكتمل أي رقية بعد، ابدأ بالقراءة وسيظهر تقدمك هنا.
        </p>
      )}
      {filteredItems.map((item) => {
        const quran = item.category === "quran" || item.id === "dua-hasbunallah"
        const count = counts[item.id] ?? 0
        const complete = completedIds.has(item.id)
        return (
          <article
            className={`${ui.paper} ${styles.card}`}
            key={item.id}
            ref={item === nextReading ? nextRef : null}
            tabIndex={-1}
            data-testid="ruqyah-item"
            data-id={item.id}
            data-category={item.category}
          >
            <div className={ui.between}>
              <span className={ed.tag}>
                <BookOpen size={16} />
                {quran ? "من القرآن الكريم" : "دعاء نبوي"}
              </span>
              <span className={styles.repeat}>
                {item.targetCount === 1 ? "مرة واحدة" : item.targetCount + " مرات"}
              </span>
            </div>
            <h3 className={ui.title}>{item.title}</h3>
            <div
              data-testid="ruqyah-text"
              lang="ar"
              dir="rtl"
              className={`${quran ? styles.scripture : styles.tradition} ${FONT_SIZE_CLASSES[fontSize]}`}
            >
              {quran ? <QuranPassages item={item} /> : <blockquote>{item.text}</blockquote>}
            </div>
            <div className={styles.details}>
              {item.note && <p className={styles.note}>{item.note}</p>}
              <p className={styles.reference}>
                <BookOpen size={15} aria-hidden />
                {item.source}
              </p>
            </div>
            {item.repeatBasis === "reading-guide" && (
              <p className={ui.notice}>عدد التكرار إرشادي وليس مأثورًا بعينه.</p>
            )}
            <div className={ui.actions}>
              <button
                className={ui.primary}
                data-testid="ruqyah-counter"
                aria-label={`زيادة عدّاد ${item.title}`}
                onClick={() => increment(item)}
                disabled={complete}
              >
                {complete ? (
                  <>
                    <Check size={17} />
                    اكتمل
                  </>
                ) : (
                  <Plus size={18} />
                )}
                <span data-testid="ruqyah-count" dir="ltr" aria-live="polite">
                  {count} / {item.targetCount}
                </span>
              </button>
              <button
                data-testid="ruqyah-reset-item"
                aria-label={`إعادة ضبط عدّاد ${item.title}`}
                disabled={!count}
                onClick={() => resetItem(item)}
              >
                <RotateCcw />
              </button>
              <button
                data-testid="ruqyah-copy"
                aria-label={`نسخ ${item.title}`}
                onClick={() => copyItem(item)}
              >
                <Copy />
              </button>
              <button
                data-testid="ruqyah-share"
                aria-label={`مشاركة ${item.title}`}
                onClick={() => shareItem(item)}
              >
                <Share2 />
              </button>
            </div>
          </article>
        )
      })}
      <EditionToast
        message={toast?.message ?? ""}
        variant={toast?.variant ?? "info"}
        isVisible={toast !== null}
        onClose={() => setToast(null)}
      />
    </div>
  )
}
