"use client"

import { useBackStep } from "@/components/use-back-step"
import { useMushafTheme } from "@/components/use-appearance"
import { isAndroidTest } from "@/lib/android-test"
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import dynamic from "next/dynamic"
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Heart,
  Image as ImageIcon,
  List,
  Moon,
  Search,
  Sun,
  X,
} from "lucide-react"
import { FloatingToast } from "@/components/floating-toast"
import type { Verse } from "./types"
import type { PageWord } from "./verse-image"
import { getJuzNumber, surahNames, surahPages, TOTAL_PAGES, toArabicNumeral } from "./utils"
import { getQuarterForPage, getQuarterLabel, SURAH_INDEX } from "./mushaf-index"
import {
  loadBookmarks,
  loadFavorites,
  loadLastPage,
  saveBookmarks,
  saveFavorites,
  saveLastPage,
  type FavoriteVerse,
  type PageBookmark,
} from "./mushaf-storage"
import {
  downloadFullMushafOffline,
  removeAndroidMushaf,
  ensureSearchIndex,
  fetchPageVersesCached,
  getOfflineCacheStatus,
  loadPageFontCached,
  prefetchPageInBackground,
  type OfflineStatus,
} from "./mushaf-cache"
import {
  computeKhatmaSummary,
  KHATMA_EVENT,
  loadKhatmaState,
  MIN_READ_DWELL_MS,
  recordReadPage,
  saveKhatmaState,
  type KhatmaState,
} from "@/lib/khatma"
import { MushafDrawer, type DrawerTab } from "./mushaf-drawer"
import { SurahHeading } from "./surah-heading"
import styles from "./text-mushaf.module.css"

const Tafsir = dynamic(() => import("@/components/mushaf-tafsir").then(m => m.MushafWithTafsir))

const FAST_READ_MIN_MS = 12_000
const KHUSHU_COOLDOWN_MS = 3 * 60 * 1000
const KHUSHU_VISIBLE_MS = 6_500

const KHUSHU_MESSAGES = [
  {
    verse: "۞  وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا  ۞",
    body: "على مَهْلٍ يا قارئَ القرآن… فكلُّ آيةٍ ربيعٌ لقلبك، تمهَّلْ لتذوقَ حلاوةَ الخشوع وطمأنينةَ التلاوة.",
  },
  {
    verse: "۞  أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ  ۞",
    body: "تأنَّ في حروفِ النورِ وامنحْ قلبكَ سكينته؛ فبركةُ القراءةِ في التدبّرِ والهدوءِ لا في العَجَلة.",
  },
  {
    verse: "۞  كِتَابٌ أَنزَلْنَاهُ إِلَيْكَ مُبَارَكٌ لِّيَدَّبَّرُوا آيَاتِهِ  ۞",
    body: "اقرأْ بهدوءٍ وخشوعٍ كأنّما تُخاطَبُ بالآياتِ وحدك… ففي الترتيلِ راحةُ الروحِ وأُنسُ الفؤاد.",
  },
  {
    verse: "۞  إِنَّ هَٰذَا الْقُرْآنَ يَهْدِي لِلَّتِي هِيَ أَقْوَمُ  ۞",
    body: "تمهَّلْ مع كلامِ ربّك… فآيةٌ تُتلى بتدبّرٍ وخشوعٍ تُنيرُ القلبَ وتشرحُ الصدر.",
  },
] as const

interface Row {
  words: PageWord[]
  title?: number
  basmala?: boolean
}

// The by_page endpoint groups verses by the older edition. These V2 pages
// also contain verses from the preceding or following API response.
const includeNext = new Set([120, 121, 122, 531, 532, 533, 564, 567, 569, 575, 583])
const includePrevious = new Set([145, 586, 588, 589, 590, 592, 593, 594, 595, 596, 597, 598, 599, 600])

// V2 line breaks where API positions and the printed glyph runs disagree.
// Keys are surah:ayah:word. Only placement changes, never the word order.
const printedLine: Record<string, number> = {
  "2:181:5": 15,
  "8:6:10": 12,
  "29:33:11": 6,
  "36:52:10": 13,
}

async function readPage(page: number, signal: AbortSignal) {
  const sources = [page]
  if (includeNext.has(page)) sources.push(page + 1)
  if (includePrevious.has(page)) sources.unshift(page - 1)
  const [responses, loadedFamily] = await Promise.all([
    Promise.all(sources.map(n => fetchPageVersesCached(n, signal))),
    loadPageFontCached(page),
    document.fonts.load("32px HafsPreview").catch(() => []),
  ])
  const verses = responses.flat().filter(v => v.page_number === page)
  if (!verses.length) throw new Error()
  const rows: Row[] = Array.from({ length: 15 }, () => ({ words: [] }))
  const chapters = new Map<number, string>()
  let matched = true
  for (const [index, verse] of verses.entries()) {
    if (index && verse.id !== verses[index - 1].id + 1) throw new Error()
    const [chapter, ayah] = verse.verse_key.split(":").map(Number)
    if (!verse.words?.length || !surahNames[chapter] || !ayah) throw new Error()
    if (!chapters.has(chapter)) chapters.set(chapter, verse.verse_key)
    const start = verse.words[0].line_number - 1
    if (ayah === 1 && start > 0) {
      const basmala = chapter !== 1 && chapter !== 9
      // When the basmala is on line one, the title ends the previous page.
      const titleIndex = start - (basmala ? 2 : 1)
      if (titleIndex >= 0) rows[titleIndex].title = chapter
      if (basmala) rows[start - 1].basmala = true
    }
    for (const source of verse.words) {
      const word = { ...source, verseKey: verse.verse_key }
      if (!word.text_uthmani || typeof word.text_uthmani !== "string") throw new Error()
      if (word.v2_page !== page || !word.code_v2) matched = false
      const position = `${verse.verse_key}:${word.position}`
      const line = printedLine[position] ?? word.line_number
      // One API token contains two printed words spanning lines 6 and 7.
      if (position === "13:37:8" && line === 7) {
        const parts = word.text_uthmani.split(" ")
        const glyphs = Array.from(word.code_v2 || "")
        if (parts.length === 2 && glyphs.length === 2) {
          parts.forEach((text, i) => rows[5 + i].words.push({ ...word, text_uthmani: text, code_v2: glyphs[i] }))
          continue
        }
      }
      rows[line - 1].words.push(word)
    }
  }
  const lastVerse = verses[verses.length - 1]
  const nextChapter = Number(lastVerse.verse_key.split(":")[0]) + 1
  if (page > 2 && !rows[14].words.length && surahPages[nextChapter] === page + 1) {
    rows[14].title = nextChapter
  }
  const family = matched ? loadedFamily : "HafsPreview"
  return { rows: rows.filter(r => r.title || r.basmala || r.words.length), chapters, family }
}

type Page = Awaited<ReturnType<typeof readPage>>
const renderedPageCache = new Map<number, Page>()

function getSurahForPage(page: number): number {
  let result = 1
  for (const surah of SURAH_INDEX) {
    if (surah.page <= page) result = surah.id
    else break
  }
  return result
}

function Sheet({
  data,
  page,
  selected,
  favoriteKeys,
  highlightedVerse,
}: {
  data: Page
  page: number
  selected: string[]
  favoriteKeys: Set<string>
  highlightedVerse: string
}) {
  const sheet = useRef<HTMLDivElement>(null)
  const qcf = data.family !== "HafsPreview"

  useLayoutEffect(() => {
    const el = sheet.current!
    // Measure after both fonts load. The selectable Arabic follows each printed word.
    const fit = () => {
      const width = el.clientWidth
      if (!width) return
      const lines = Array.from(el.querySelectorAll<HTMLElement>("[data-line]"))
      // One scale for the entire page. Short lines retain their natural size.
      const widest = Math.max(...lines.map(line => line.offsetWidth))
      const scale = (width - 1) / Math.max(widest, page <= 2 ? 390 : 502)
      const words = Array.from(el.querySelectorAll<HTMLElement>("[data-glyph]"))
      const ratios = words.map(word => word.offsetWidth / Math.max(1, (word.firstElementChild as HTMLElement).offsetWidth))
      el.style.setProperty("--page-scale", String(scale))
      words.forEach((word, i) => {
        const arabic = word.firstElementChild as HTMLElement
        arabic.style.transform = `scaleX(${ratios[i]})`
      })
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(el)
    return () => observer.disconnect()
  }, [data, page])

  return (
    <div ref={sheet} className={styles.sheet} style={{ gridTemplateRows: `repeat(${data.rows.length}, 1fr)` }}>
      {data.rows.map((row, i) => (
        <div className={styles.row} key={i}>
          {row.title && <SurahHeading chapter={row.title} />}
          {row.basmala && <SurahHeading />}
          {!!row.words.length && (
            <div className={styles.fit}>
              <div data-line style={{ fontFamily: data.family }}>
                {row.words.map(word => (
                  <span
                    key={word.id}
                    data-ayah={word.verseKey}
                    data-selected={selected.includes(word.verseKey)}
                    data-fav={favoriteKeys.has(word.verseKey) || undefined}
                    data-flash={highlightedVerse === word.verseKey || undefined}
                    data-glyph={qcf ? word.code_v2.replace(/ /g, "") : undefined}
                    className={styles.word}
                  >
                    <span className={qcf ? styles.arabic : undefined}>{word.text_uthmani} </span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

export default function TextMushaf({
  onExit,
  initialPage,
  khatmaMode = false,
}: {
  onExit: () => void
  initialPage?: number
  khatmaMode?: boolean
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const startPage =
    initialPage && Number.isInteger(initialPage) && initialPage >= 1 && initialPage <= TOTAL_PAGES
      ? initialPage
      : loadLastPage()
  const [page, setPage] = useState<number>(startPage)
  const [data, setData] = useState<Page | undefined>(() => renderedPageCache.get(startPage))
  const [khatma, setKhatma] = useState<KhatmaState>(() => loadKhatmaState())
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const { night, setMode } = useMushafTheme()
  const [tools, setTools] = useState(false)
  const slider = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<number | null>(null)
  const displayedPage = preview ?? page
  const [drawerTab, setDrawerTab] = useState<DrawerTab | null>(null)
  const [verse, setVerse] = useState("")
  const [selected, setSelected] = useState<string[]>([])
  const [highlightedVerse, setHighlightedVerse] = useState("")
  const [bookmarks, setBookmarks] = useState<PageBookmark[]>(() => loadBookmarks())
  const [favorites, setFavorites] = useState<FavoriteVerse[]>(() => loadFavorites())
  const [offlineStatus, setOfflineStatus] = useState<OfflineStatus>({
    cachedPages: 0,
    totalPages: TOTAL_PAGES,
    searchIndexCached: false,
  })
  const [downloadingOffline, setDownloadingOffline] = useState(false)
  const downloadAbort = useRef<AbortController | null>(null)
  const [toast, setToast] = useState<{ message: string; error: boolean }>()
  const [khushuNote, setKhushuNote] = useState<{ verse: string; body: string } | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const flashTimer = useRef<number | undefined>(undefined)
  const khushuTimer = useRef<number | undefined>(undefined)
  const pageElapsedMs = useRef(0)
  const fastReadStreak = useRef(0)
  const lastKhushuShownAt = useRef(0)
  const khushuIndex = useRef(0)
  const held = useRef(false)
  const holdStart = useRef<{ x: number; y: number } | null>(null)
  const showTools = tools && !verse && !drawerTab && !selected.length

  const currentSurahId = useMemo(
    () => (data ? Array.from(data.chapters.keys())[0] : getSurahForPage(page)),
    [data, page]
  )
  const currentQuarter = useMemo(() => getQuarterForPage(page), [page])
  const previewSurahId = useMemo(() => getSurahForPage(displayedPage), [displayedPage])
  const isCurrentPageBookmarked = useMemo(
    () => bookmarks.some(b => b.page === page),
    [bookmarks, page]
  )
  const favoriteKeys = useMemo(() => new Set(favorites.map(f => f.verseKey)), [favorites])
  const allSelectedFavorited = useMemo(
    () => selected.length > 0 && selected.every(key => favoriteKeys.has(key)),
    [selected, favoriteKeys]
  )

  const selectedLabel = useMemo(() => {
    if (!selected.length) return ""
    if (selected.length === 1) {
      const [s, a] = selected[0].split(":").map(Number)
      return `سورة ${surahNames[s]} · الآية ${toArabicNumeral(a)}`
    }
    return `تم تحديد ${toArabicNumeral(selected.length)} آيات`
  }, [selected])

  const khatmaSummary = useMemo(() => computeKhatmaSummary(khatma), [khatma])
  const isCurrentPageRead = useMemo(() => khatma.readPages.includes(page), [khatma.readPages, page])

  // Keep khatma state synced if changed elsewhere
  useEffect(() => {
    const sync = () => setKhatma(loadKhatmaState())
    window.addEventListener(KHATMA_EVENT, sync)
    window.addEventListener("storage", sync)
    return () => {
      window.removeEventListener(KHATMA_EVENT, sync)
      window.removeEventListener("storage", sync)
    }
  }, [])

  // Smart Reading Tracker: silently counts a page after MIN_READ_DWELL_MS (18s) of active,
  // visible reading on the page — never interrupts calm reading with per-page popups.
  useEffect(() => {
    pageElapsedMs.current = 0
    if (!data || drawerTab || verse || preview !== null) return
    let counted = false
    const STEP_MS = 1000

    const interval = window.setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return
      pageElapsedMs.current += STEP_MS
      if (counted || pageElapsedMs.current < MIN_READ_DWELL_MS) return

      counted = true
      fastReadStreak.current = 0
      const current = loadKhatmaState()
      const prevSummary = computeKhatmaSummary(current)
      const outcome = recordReadPage(current, page)
      if (!outcome.newlyRecordedInKhatma && !outcome.newlyRecordedToday) return

      saveKhatmaState(outcome.state)
      setKhatma(outcome.state)
      try {
        window.localStorage.setItem("quran_last_read", String(page))
      } catch {
        // ignore
      }

      const nextSummary = computeKhatmaSummary(outcome.state)
      if (outcome.khatmaJustCompleted) {
        notify("🎉 ما شاء الله! أتممت ختمة القرآن الكريم بالكامل!")
      } else if (!prevSummary.isTodayComplete && nextSummary.isTodayComplete) {
        notify("🎉 أحسنت! أتممت ورد اليوم بالكامل في خطة الختمة!")
      }
    }, STEP_MS)

    return () => window.clearInterval(interval)
  }, [page, data, drawerTab, verse, preview])

  function dismissKhushu() {
    window.clearTimeout(khushuTimer.current)
    setKhushuNote(null)
  }

  function showKhushuReminder() {
    window.clearTimeout(khushuTimer.current)
    const msg = KHUSHU_MESSAGES[khushuIndex.current % KHUSHU_MESSAGES.length]
    khushuIndex.current += 1
    setKhushuNote(msg)
    khushuTimer.current = window.setTimeout(() => setKhushuNote(null), KHUSHU_VISIBLE_MS)
  }

  function notify(message: string, isError = false) {
    setToast({ message, error: isError })
  }

  function cancelHold() {
    window.clearTimeout(timer.current)
  }

  useEffect(() => {
    return () => {
      cancelHold()
      window.clearTimeout(flashTimer.current)
      window.clearTimeout(khushuTimer.current)
      downloadAbort.current?.abort()
    }
  }, [])

  // Warm offline status & search index quietly in the background
  useEffect(() => {
    let active = true
    getOfflineCacheStatus().then(status => {
      if (active) setOfflineStatus(status)
    })
    if (isAndroidTest()) return () => { active = false }
    const warmTimer = window.setTimeout(() => {
      ensureSearchIndex()
        .then(() => {
          if (active) {
            setOfflineStatus(prev => ({ ...prev, searchIndexCached: true }))
          }
        })
        .catch(() => {})
    }, 1200)
    return () => {
      active = false
      window.clearTimeout(warmTimer)
    }
  }, [])

  async function startOfflineDownload() {
    if (downloadingOffline) return
    const controller = new AbortController()
    downloadAbort.current = controller
    setDownloadingOffline(true)
    try {
      const result = await downloadFullMushafOffline(progress => {
        setOfflineStatus({
          cachedPages: progress.cachedPages,
          totalPages: progress.totalPages,
          searchIndexCached: true,
        })
      }, controller.signal)
      if (result.done) {
        notify(
          result.failedPages > 0
            ? `تم حفظ ${toArabicNumeral(result.cachedPages)} صفحة (${toArabicNumeral(result.failedPages)} لم تكتمل)`
            : "تم حفظ المصحف كاملًا — يعمل الآن بدون إنترنت ✓"
        )
      }
    } catch {
      notify("تعذّر حفظ المصحف أوفلاين — تحقّق من الاتصال أو المساحة المتاحة", true)
    } finally {
      downloadAbort.current = null
      setDownloadingOffline(false)
      getOfflineCacheStatus().then(setOfflineStatus).catch(() => {})
    }
  }

  function pauseOfflineDownload() {
    downloadAbort.current?.abort()
    setDownloadingOffline(false)
    notify("تم إيقاف التحميل مؤقتًا — يمكنك استكماله لاحقًا")
  }

  useEffect(() => {
    saveLastPage(page)
  }, [page])

  function flashVerse(verseKey: string) {
    window.clearTimeout(flashTimer.current)
    setHighlightedVerse(verseKey)
    flashTimer.current = window.setTimeout(() => setHighlightedVerse(""), 3600)
  }

  function toggleAyah(key: string) {
    setSelected(keys => keys.includes(key) ? keys.filter(k => k !== key) : [...keys, key])
  }

  function toggleCurrentPageBookmark() {
    setBookmarks(prev => {
      const exists = prev.some(b => b.page === page)
      const next = exists
        ? prev.filter(b => b.page !== page)
        : [
            {
              page,
              surahId: currentSurahId,
              juz: getJuzNumber(page),
              hizb: currentQuarter.hizb,
              savedAt: Date.now(),
            },
            ...prev,
          ]
      saveBookmarks(next)
      notify(exists ? `تمت إزالة علامة صفحة ${toArabicNumeral(page)}` : `تم حفظ المرجع عند صفحة ${toArabicNumeral(page)}`)
      return next
    })
  }

  function removeBookmark(targetPage: number) {
    setBookmarks(prev => {
      const next = prev.filter(b => b.page !== targetPage)
      saveBookmarks(next)
      return next
    })
    notify(`تم حذف علامة صفحة ${toArabicNumeral(targetPage)}`)
  }

  function getSelectedVerseTexts(): Map<string, string> {
    const map = new Map<string, string[]>()
    if (!data) return new Map()
    for (const row of data.rows) {
      for (const word of row.words) {
        if (!selected.includes(word.verseKey)) continue
        if (!map.has(word.verseKey)) map.set(word.verseKey, [])
        map.get(word.verseKey)!.push(word.text_uthmani)
      }
    }
    const result = new Map<string, string>()
    for (const [k, words] of map) result.set(k, words.join(" "))
    return result
  }

  function toggleSelectedFavorites() {
    if (!selected.length) return
    const texts = getSelectedVerseTexts()
    setFavorites(prev => {
      const existing = new Set(prev.map(f => f.verseKey))
      const removing = selected.every(key => existing.has(key))
      let next: FavoriteVerse[]
      if (removing) {
        next = prev.filter(f => !selected.includes(f.verseKey))
      } else {
        const additions: FavoriteVerse[] = []
        for (const key of selected) {
          if (existing.has(key)) continue
          const [surahId, ayah] = key.split(":").map(Number)
          additions.push({
            verseKey: key,
            page,
            surahId,
            ayah,
            text: texts.get(key) || "",
            savedAt: Date.now(),
          })
        }
        next = [...additions, ...prev]
      }
      saveFavorites(next)
      notify(removing ? "تمت الإزالة من المفضلة" : "تمت الإضافة إلى المفضلة")
      return next
    })
  }

  function removeFavorite(verseKey: string) {
    setFavorites(prev => {
      const next = prev.filter(f => f.verseKey !== verseKey)
      saveFavorites(next)
      return next
    })
    notify("تمت الإزالة من المفضلة")
  }

  async function copyPlainText(text: string) {
    try {
      await navigator.clipboard.writeText(text)
      notify("تم نسخ النص")
    } catch {
      notify("تعذّر النسخ، تحقّق من إذن الحافظة", true)
    }
  }

  async function exportSelection(mode: "text" | "copy-image" | "download-image") {
    if (!data || !selected.length) return
    const rows = data.rows.map(row => row.words.filter(word => selected.includes(word.verseKey))).filter(row => row.length)
    try {
      if (mode === "copy-image") {
        const { copyVerseImage } = await import("./verse-image")
        const outcome = await copyVerseImage(rows, data.family, page)
        notify(
          outcome === "copied"
            ? "تم نسخ الصورة. الصقها في تطبيق يدعم الصور."
            : "تعذّر النسخ، فتم تنزيل الصورة."
        )
      } else if (mode === "download-image") {
        const { saveVerseImage } = await import("./verse-image")
        await saveVerseImage(rows, data.family, page)
        notify("بدأ تنزيل الصورة")
      } else {
        const texts = getSelectedVerseTexts()
        await navigator.clipboard.writeText(Array.from(texts.values()).join("\n"))
        notify("تم نسخ الآيات المحددة")
      }
    } catch {
      notify(
        mode === "text" ? "تعذّر النسخ، تحقّق من إذن الحافظة" :
          mode === "copy-image" ? "تعذّر نسخ الصورة. حاول مجددًا أو اختر تنزيل الصورة كملف." : "تعذّر تجهيز صورة الآية",
        true
      )
    }
  }

  function openTafsirForVerse(verseKey: string) {
    setSelected([])
    setDrawerTab(null)
    setTools(false)
    setVerse(verseKey)
  }

  useEffect(() => {
    const node = dialog.current!
    const old = document.documentElement.style.overflow
    document.documentElement.style.overflow = "hidden"
    node.showModal()
    return () => {
      node.close()
      document.documentElement.style.overflow = old
    }
  }, [])

  useEffect(() => {
    const cached = renderedPageCache.get(page)
    if (cached) {
      setData(cached)
      setError(false)
      prefetchPageInBackground(page + 1)
      prefetchPageInBackground(page - 1)
      return
    }
    const controller = new AbortController()
    readPage(page, controller.signal).then(result => {
      if (!controller.signal.aborted) {
        renderedPageCache.set(page, result)
        setData(result)
        prefetchPageInBackground(page + 1)
        prefetchPageInBackground(page - 1)
        getOfflineCacheStatus().then(setOfflineStatus).catch(() => {})
      }
    }).catch(() => {
      if (!controller.signal.aborted) setError(true)
    })
    return () => controller.abort()
  }, [page, attempt])

  useEffect(() => {
    if (!drawerTab && !verse && document.activeElement !== slider.current) {
      dialog.current?.querySelector<HTMLElement>("[tabindex]")?.focus()
    }
  }, [page, drawerTab, verse])

  // Native change fires when the thumb is released. React onChange fires
  // on each input, so use it only to preview the destination page.
  useEffect(() => {
    const input = slider.current
    if (!input) return
    const commit = () => go(input.valueAsNumber)
    input.addEventListener("change", commit)
    return () => input.removeEventListener("change", commit)
  }, [showTools, page])

  function go(next: number, highlightKey?: string) {
    if (!Number.isInteger(next) || next < 1 || next > TOTAL_PAGES) return
    setDrawerTab(null)
    setPreview(null)
    if (highlightKey) flashVerse(highlightKey)
    if (page === next) return

    // Detect hasty sequential reading (12s..24s per page, e.g. 14-16s rushing, while ignoring
    // browsing/flipping < 12s) and gently remind the reader to slow down with Khushu'.
    if (!highlightKey && next === page + 1 && page > 2) {
      const spent = pageElapsedMs.current
      if (spent >= FAST_READ_MIN_MS && spent < MIN_READ_DWELL_MS) {
        fastReadStreak.current += 1
        if (
          fastReadStreak.current >= 2 &&
          Date.now() - lastKhushuShownAt.current >= KHUSHU_COOLDOWN_MS
        ) {
          fastReadStreak.current = 0
          lastKhushuShownAt.current = Date.now()
          showKhushuReminder()
        }
      } else {
        fastReadStreak.current = 0
      }
    } else {
      fastReadStreak.current = 0
    }

    cancelHold()
    setSelected([])
    setError(false)
    setData(renderedPageCache.get(next))
    setPage(next)
  }

  function back() {
    if (verse) setVerse("")
    else if (selected.length) setSelected([])
    else if (drawerTab) setDrawerTab(null)
    else if (tools) {
      setPreview(null)
      setTools(false)
    } else onExit()
  }

  useBackStep(true, back, 20)
  const tafsirTitle = useMemo(() => {
    if (!verse) return ""
    const [s, a] = verse.split(":").map(Number)
    return `سورة ${surahNames[s]} · الآية ${toArabicNumeral(a)}`
  }, [verse])

  return (
    <dialog
      ref={dialog}
      data-reading-font
      dir="rtl"
      aria-label="المصحف"
      className={night ? `${styles.reader} ${styles.night}` : styles.reader}
      onCancel={e => { e.preventDefault(); back() }}
      onKeyDown={e => {
        if (selected.length) {
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c") {
            e.preventDefault()
            void exportSelection("text")
          }
          return
        }
        if (drawerTab || verse || (e.target as HTMLElement).matches("input")) return
        if (e.key === "Enter" && (e.target as HTMLElement).matches("[tabindex]")) setTools(value => !value)
        if (e.key === "ArrowLeft") go(page + 1)
        if (e.key === "ArrowRight") go(page - 1)
        if (e.key === "Home") setDrawerTab("surahs")
      }}
    >
      {!showTools && !selected.length && !verse && (
        <button
          className={styles.back}
          onClick={back}
          aria-label={drawerTab ? "العودة للقراءة" : "خروج من المصحف"}
        >
          <ArrowRight size={21} />
        </button>
      )}

      {verse ? (
        <div className={styles.tafsirShell}>
          <div className={styles.tafsirTopBar}>
            <button type="button" className={styles.tafsirReturnBtn} onClick={back}>
              <ArrowRight size={18} />
              <span>العودة لصفحة {toArabicNumeral(page)}</span>
            </button>
            <span className={styles.tafsirRef}>{tafsirTitle}</span>
          </div>
          <div className={styles.tafsirScroll}>
            <Tafsir initialVerse={verse} onBack={back} />
          </div>
        </div>
      ) : (
        <div
          key={page}
          className={styles.paper}
          tabIndex={0}
          aria-label="اضغط الوسط لإظهار أدوات القراءة أو إخفائها، أو اضغط مطوّلاً على أي آية للتفسير والنسخ"
          onPointerDown={e => {
            cancelHold()
            held.current = false
            const key = (e.target as HTMLElement).closest<HTMLElement>("[data-ayah]")?.dataset.ayah
            if (!key || e.button !== 0 || !e.isPrimary) return
            const x = e.clientX
            const y = e.clientY
            holdStart.current = { x, y }
            timer.current = window.setTimeout(() => {
              held.current = true
              touch.current = null
              window.getSelection()?.removeAllRanges()
              setTools(false)
              toggleAyah(key)
            }, 460)
          }}
          onPointerMove={e => {
            const start = holdStart.current
            if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) cancelHold()
          }}
          onPointerUp={cancelHold}
          onPointerCancel={cancelHold}
          onPointerLeave={cancelHold}
          onContextMenu={e => {
            if ((e.target as HTMLElement).closest("[data-ayah]")) e.preventDefault()
          }}
          onTouchStart={e => {
            const t = e.touches[0]
            touch.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null
          }}
          onTouchEnd={e => {
            const start = touch.current
            touch.current = null
            if (selected.length || !start || !window.getSelection()?.isCollapsed || (window.visualViewport?.scale ?? 1) > 1) return
            const dx = e.changedTouches[0].clientX - start.x
            const dy = e.changedTouches[0].clientY - start.y
            if (Math.abs(dx) > Math.max(48, Math.abs(dy) * 1.5)) go(page + Math.sign(dx))
          }}
          onClick={e => {
            if (held.current || !window.getSelection()?.isCollapsed || (e.target as HTMLElement).closest("button")) return
            if (selected.length) {
              const key = (e.target as HTMLElement).closest<HTMLElement>("[data-ayah]")?.dataset.ayah
              if (key) toggleAyah(key)
              return
            }
            const x = e.clientX / window.innerWidth
            if (x < 0.25) go(page + 1)
            else if (x > 0.75) go(page - 1)
            else {
              setPreview(null)
              setTools(value => !value)
            }
          }}
        >
          {isCurrentPageBookmarked && (
            <button
              type="button"
              className={styles.pageRibbon}
              onClick={() => setDrawerTab("bookmarks")}
              aria-label="صفحة محفوظة في المراجع — عرض العلامات"
              title="مرجع محفوظ"
            >
              <Bookmark size={14} fill="currentColor" />
            </button>
          )}
          {data ? (
            <>
              <header>
                <span>
                  الجزء <bdi>{toArabicNumeral(getJuzNumber(page))}</bdi>
                  <small className={styles.headerQuarter}> · {getQuarterLabel(currentQuarter)}</small>
                </span>
                <span>{surahNames[Array.from(data.chapters.keys())[0]]}</span>
              </header>
              <Sheet
                data={data}
                page={page}
                selected={selected}
                favoriteKeys={favoriteKeys}
                highlightedVerse={highlightedVerse}
              />
              <div className={styles.folio} aria-live="polite">
                <span className={styles.folioLine} aria-hidden="true" />
                <span className={styles.folioBadge}>
                  <i className={styles.folioDot} aria-hidden="true">۞</i>
                  <b>{toArabicNumeral(page)}</b>
                  <i className={styles.folioDot} aria-hidden="true">۞</i>
                </span>
                <span className={styles.folioLine} aria-hidden="true" />
              </div>
            </>
          ) : error ? (
            <div role="alert" className={styles.errorBox}>
              تعذّر تحميل الصفحة{" "}
              <button onClick={() => { setError(false); setAttempt(a => a + 1) }}>إعادة المحاولة</button>
            </div>
          ) : (
            <p role="status">جارٍ تحميل الصفحة…</p>
          )}
        </div>
      )}

      <FloatingToast
        isVisible={!!toast}
        message={toast?.message ?? ""}
        variant={toast?.error ? "error" : "success"}
        onClose={() => setToast(undefined)}
        autoCloseMs={2200}
      />

      {/* GENTLE KHUSHU' REMINDER (only on hasty consecutive reading, tap to dismiss or auto-fade) */}
      {khushuNote && !verse && !drawerTab && (
        <button
          type="button"
          className={styles.khushuBanner}
          onClick={dismissKhushu}
          aria-live="polite"
          aria-label="تذكير لطيف بالخشوع — اضغط للإخفاء"
        >
          <span className={styles.khushuVerse}>{khushuNote.verse}</span>
          <span className={styles.khushuBody}>{khushuNote.body}</span>
          <span className={styles.khushuProgress} aria-hidden="true" />
        </button>
      )}

      {/* PREMIUM VERSE SELECTION ACTION SHEET */}
      {!!selected.length && !verse && (
        <div className={`${styles.bar} ${styles.selectionSheet}`} role="group" aria-label="إجراءات الآيات المحددة">
          <div className={styles.selectionHead}>
            <span className={styles.selectionRef} aria-live="polite">{selectedLabel}</span>
            <div className={styles.selectionHeadActions}>
              <button
                type="button"
                className={styles.iconMiniBtn}
                onClick={() => exportSelection("download-image")}
                aria-label="تنزيل الصورة كملف"
                title="تنزيل الصورة كملف"
              >
                <Download size={16} />
              </button>
              <button
                type="button"
                className={styles.iconMiniBtn}
                onClick={() => setSelected([])}
                aria-label="إلغاء التحديد"
              >
                <X size={17} />
              </button>
            </div>
          </div>

          <div className={styles.selectionActions}>
            <button type="button" onClick={() => openTafsirForVerse(selected[0])}>
              <BookOpen size={18} />
              <span>تفسير</span>
            </button>
            <button type="button" onClick={() => exportSelection("text")}>
              <Copy size={18} />
              <span>نسخ</span>
            </button>
            <button type="button" onClick={() => exportSelection("copy-image")}>
              <ImageIcon size={18} />
              <span>نسخ كصورة</span>
            </button>
            <button
              type="button"
              className={allSelectedFavorited ? styles.favBtnActive : undefined}
              onClick={toggleSelectedFavorites}
            >
              <Heart size={18} fill={allSelectedFavorited ? "currentColor" : "none"} />
              <span>{allSelectedFavorited ? "في المفضلة" : "مفضلة"}</span>
            </button>
          </div>
        </div>
      )}

      {/* PREMIUM TOP & BOTTOM READING TOOLS */}
      {showTools && (
        <>
          <div className={`${styles.bar} ${styles.top}`} role="group" aria-label="أدوات القراءة">
            <button type="button" onClick={onExit} aria-label="خروج من المصحف">
              <ArrowRight />
            </button>
            <button
              type="button"
              className={styles.chapterBtn}
              onClick={() => setDrawerTab("surahs")}
              aria-label="فتح دليل السور والأرباع"
            >
              <strong>سورة {surahNames[currentSurahId]}</strong>
              <small>
                الجزء {toArabicNumeral(getJuzNumber(page))} · {getQuarterLabel(currentQuarter)}
              </small>
            </button>
            <button
              type="button"
              className={isCurrentPageBookmarked ? styles.bookmarkedBtn : undefined}
              onClick={toggleCurrentPageBookmark}
              aria-label={isCurrentPageBookmarked ? "إزالة المرجع المحفوظ" : "حفظ المرجع في هذه الصفحة"}
              title={isCurrentPageBookmarked ? "إزالة المرجع" : "حفظ المرجع"}
            >
              <Bookmark fill={isCurrentPageBookmarked ? "currentColor" : "none"} />
            </button>
            <button type="button" onClick={() => setDrawerTab("search")} aria-label="البحث في القرآن">
              <Search />
            </button>
            <button
              type="button"
              onClick={() => setMode(night ? "light" : "dark")}
              aria-label={night ? "القراءة النهارية" : "القراءة الليلية"}
            >
              {night ? <Sun /> : <Moon />}
            </button>
            <button type="button" onClick={() => setDrawerTab("surahs")} aria-label="الفهرس والأرباع والمفضلة">
              <List />
            </button>
          </div>

          <div className={`${styles.bar} ${styles.bottom}`} role="group" aria-label="تقليب الصفحات">
            {preview !== null && (
              <div className={styles.sliderPreview} aria-live="polite">
                <span>سورة {surahNames[previewSurahId]}</span>
                <i>·</i>
                <span>الجزء {toArabicNumeral(getJuzNumber(displayedPage))}</span>
                <i>·</i>
                <b>ص {toArabicNumeral(displayedPage)}</b>
              </div>
            )}
            <div className={styles.sliderWrap}>
              <input
                ref={slider}
                type="range"
                dir="rtl"
                aria-label="انتقل إلى صفحة"
                min={1}
                max={TOTAL_PAGES}
                value={displayedPage}
                aria-valuetext={`صفحة ${displayedPage}`}
                style={{
                  backgroundImage: `linear-gradient(to left, var(--gold) ${(displayedPage - 1) * 100 / (TOTAL_PAGES - 1)}%, var(--track) 0)`,
                }}
                onChange={e => setPreview(e.target.valueAsNumber)}
                onKeyDown={e => { if (e.key === "Escape") setPreview(null) }}
                onBlur={() => setPreview(null)}
              />
            </div>
            <div className={styles.turn}>
              <button
                type="button"
                className={styles.turnNavBtn}
                disabled={page === 1}
                onClick={() => go(page - 1)}
                aria-label="الصفحة السابقة"
              >
                <ChevronRight size={18} /> <span>السابقة</span>
              </button>
              <button
                type="button"
                className={styles.number}
                onClick={() => setDrawerTab("quarters")}
                aria-label="الانتقال بالأرباع أو الصفحة"
              >
                <span className={styles.numberMain}>
                  <b>{toArabicNumeral(displayedPage)}</b>
                  <small> / {toArabicNumeral(TOTAL_PAGES)}</small>
                </span>
                <span className={styles.numberSub}>{getQuarterLabel(currentQuarter)}</span>
              </button>
              <button
                type="button"
                className={styles.turnNavBtn}
                disabled={page === TOTAL_PAGES}
                onClick={() => go(page + 1)}
                aria-label="الصفحة التالية"
              >
                <span>التالية</span> <ChevronLeft size={18} />
              </button>
            </div>
            <div className={styles.bottomDockRow}>
              <button type="button" className={styles.dockChip} onClick={() => setDrawerTab("quarters")}>
                الأرباع
              </button>
              <button type="button" className={styles.dockChip} onClick={() => setDrawerTab("bookmarks")}>
                العلامات
              </button>
              <button type="button" className={styles.dockChip} onClick={() => setDrawerTab("favorites")}>
                المفضلة
              </button>
              {(khatmaMode || khatmaSummary.readCount > 0) && (
                <span className={styles.dockKhatmaPill}>
                  {isCurrentPageRead ? "✓" : "•"} ورد اليوم {toArabicNumeral(khatmaSummary.todayReadInAssignment)}/{toArabicNumeral(khatmaSummary.todayTargetPages)}
                </span>
              )}
            </div>
          </div>
        </>
      )}

      {/* PREMIUM TABBED MUSHAF DRAWER */}
      {drawerTab && (
        <MushafDrawer
          initialTab={drawerTab}
          currentPage={page}
          currentSurahId={currentSurahId}
          bookmarks={bookmarks}
          favorites={favorites}
          isCurrentPageBookmarked={isCurrentPageBookmarked}
          offlineStatus={offlineStatus}
          downloadingOffline={downloadingOffline}
          onStartOfflineDownload={startOfflineDownload}
          onPauseOfflineDownload={pauseOfflineDownload}
          onRemoveOffline={isAndroidTest() ? async () => {
            if (downloadAbort.current) return
            try {
              await removeAndroidMushaf()
              setOfflineStatus(await getOfflineCacheStatus())
              notify("حُذف تنزيل المصحف وبقيت علاماتك وآخر قراءة.")
            } catch {
              notify("تعذّر حذف التنزيل. حاول مرة أخرى.", true)
            }
          } : undefined}
          onClose={() => setDrawerTab(null)}
          onSelectPage={(targetPage, highlightKey) => go(targetPage, highlightKey)}
          onToggleBookmark={toggleCurrentPageBookmark}
          onRemoveBookmark={removeBookmark}
          onRemoveFavorite={removeFavorite}
          onOpenTafsir={openTafsirForVerse}
          onCopyText={copyPlainText}
        />
      )}
    </dialog>
  )
}
