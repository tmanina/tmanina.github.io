"use client"

import { useLanguage } from "@/components/language-provider"
import { openShare } from "@/lib/share-card"
import { useMushafWakeLock } from "./hooks/use-mushaf-wake-lock"
import { useBackStep } from "@/components/use-back-step"
import { useMushafTheme } from "@/components/use-appearance"
import { isAndroidTest } from "@/lib/android-test"
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import dynamic from "next/dynamic"
import {
  ArrowRight,
  Bookmark,
  BookOpenText,
  ChevronDown,
  Feather,
  CheckCircle2,
  Download,
  BookmarkCheck,
  Copy,
  Heart,
  Images,
  Share2,
  List,
  Moon,
  Search,
  Sun,
  X,
} from "lucide-react"
import { FloatingToast } from "@/components/floating-toast"
import { lightFont, isGlyphFont, loadLightPage } from "./light-mushaf"
import type { Verse } from "./types"
import type { PageWord } from "./verse-image"
import { getJuzNumber, surahNames, surahPages, TOTAL_PAGES, toArabicNumeral } from "./utils"
import { VerseTafsir } from "./verse-tafsir"
import { getPageForVerse, getQuarterForPage, getQuarterLabel, SURAH_INDEX } from "./mushaf-index"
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
  loadKhatmaState,
  MIN_READ_DWELL_MS,
  recordReadPage,
  saveKhatmaState,
} from "@/lib/khatma"
import { MushafDrawer, type DrawerTab } from "./mushaf-drawer"
import { SurahHeading } from "./surah-heading"
import { VersePlayer } from "./verse-player"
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

async function readPage(page: number, signal: AbortSignal, light = false) {
  const sources = [page]
  if (includeNext.has(page)) sources.push(page + 1)
  if (includePrevious.has(page)) sources.unshift(page - 1)
  const [responses, loadedFamily] = light
    ? [[await loadLightPage(page)], lightFont] as const
    : await Promise.all([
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
        if (parts.length === 2 && (light || glyphs.length === 2)) {
          parts.forEach((text, i) => rows[5 + i].words.push({ ...word, text_uthmani: text, code_v2: glyphs[i] ?? "" }))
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
  const family = light ? lightFont : matched ? loadedFamily : "HafsPreview"
  return { rows: rows.filter(r => r.title || r.basmala || r.words.length), chapters, family }
}

type Page = Awaited<ReturnType<typeof readPage>>
const renderedPageCache = new Map<number, Page>()

const modeKey = "tmanina-android-test-mushaf-style"
function preference() {
  try { return localStorage.getItem(modeKey) } catch { return null }
}

async function loadPassage(key: string, signal: AbortSignal, light: boolean) {
  const target = getPageForVerse(key)
  const page = light ? await readPage(target, signal, true) : renderedPageCache.get(target) ?? await readPage(target, signal)
  const words = page.rows.flatMap(row => row.words).filter(word => word.verseKey === key)
  if (!words.length || signal.aborted) throw new Error()
  if (!light) renderedPageCache.set(target, page)
  return {
    family: page.family,
    glyphs: !isGlyphFont(page.family) ? "" : words.map(w => w.code_v2).join(" "),
    text: words.map(w => w.text_uthmani).join(" "),
  }
}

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
  spoken,
  favoriteKeys,
  highlightedVerse,
}: {
  data: Page
  page: number
  selected: string[]
  spoken: number | null
  favoriteKeys: Set<string>
  highlightedVerse: string
}) {
  const sheet = useRef<HTMLDivElement>(null)
  const qcf = isGlyphFont(data.family)

  useLayoutEffect(() => {
    const el = sheet.current!
    // Measure after both fonts load. The selectable Arabic follows each printed word.
    const fit = () => {
      const width = el.clientWidth
      if (!width) return
      const lines = Array.from(el.querySelectorAll<HTMLElement>("[data-line]"))
      if (data.family === lightFont) {
        // Keep Hafs letters at a consistent height across the page. Fit the
        // width independently, limiting compression on particularly dense lines.
        const available = width - 1
        const widths = lines.map(line => line.offsetWidth)
        const rowHeight = lines[0]?.parentElement?.parentElement?.getBoundingClientRect().height ?? 0
        const heightScale = Math.min(available / (page <= 2 ? 390 : 445), rowHeight / 50)
        lines.forEach((line, i) => {
          const x = available / Math.max(widths[i], page <= 2 ? 390 : 437)
          const y = Math.min(heightScale, x / 0.9)
          line.parentElement!.style.transform = `scale(${x}, ${y})`
        })
        return
      }
      // QCF uses a single scale for the printed page.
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
    <div key={data.family} ref={sheet} className={styles.sheet} data-light={data.family === lightFont || undefined} style={{ gridTemplateRows: `repeat(${data.rows.length}, 1fr)` }}>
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
                    data-selected={selected.includes(word.verseKey) && (spoken === null || word.position === spoken)}
                    data-speaking={spoken === word.position && selected.includes(word.verseKey) || undefined}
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

function FolioOrnamentHalf() {
  return (
    <>
      <path fill="#70a569" d="M5 18V10Q5 3 12 3H61C72 3 79 8 78 14C78 18 72 20 70 16C69 13 73 11 74 14C77 9 69 5 65 5Q71 9 67 12Q66 5 58 5H12Q8 5 9 8C14 6 13 12 10 11Q7 11 7 9V18Z" />
      <path fill="#6ba263" d="M77 11C84 18 95 17 95 9C95 3 89 3 88 7C87 10 90 11 91 8C94 13 85 14 85 8C81 10 77 7 76 3C84 7 89 -1 96 5Q100 1 103 5C97 4 100 14 93 17Q83 21 77 11Z" />
      <path fill="#dd8faa" d="M99 12Q98 4 104 7Q109 6 109 12Q116 13 112 18H104Z" />
      <path fill="#c0dba0" d="M94 18Q97 16 98 14L102 16Q99 10 104 7L106 14Q111 11 113 14L107 18"/>
    </>
  )
}

function PageNumber({ page }: { page: number }) {
  return (
    <div className={styles.folio} data-even={page % 2 === 0} aria-live="polite">
      <span className={styles.folioBadge}>
        <svg aria-hidden="true" width="116" height="36" viewBox="0 0 116 36">
          <g stroke="#365e42" strokeWidth=".85" strokeLinejoin="round">
            <FolioOrnamentHalf />
            <g transform="translate(0 36) scale(1 -1)">
              <FolioOrnamentHalf />
            </g>
            <path fill="#db8aa1" d="M76 18Q80 13 84 18Q80 23 76 18Z" />
          </g>
        </svg>
        <b>{toArabicNumeral(page)}</b>
      </span>
    </div>
  )
}

export default function TextMushaf({
  onExit,
  initialPage,
}: {
  onExit: () => void
  initialPage?: number
  khatmaMode?: boolean
}) {
  const { t } = useLanguage()
  useMushafWakeLock()
  const dialog = useRef<HTMLDialogElement>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const startPage =
    initialPage && Number.isInteger(initialPage) && initialPage >= 1 && initialPage <= TOTAL_PAGES
      ? initialPage
      : loadLastPage()
  const [page, setPage] = useState<number>(startPage)
  const hybrid = isAndroidTest()
  const [light, setLight] = useState(() => hybrid && preference() !== "madina")
  const [picker, setPicker] = useState(false)
  const [data, setData] = useState<Page | undefined>(() => light ? undefined : renderedPageCache.get(startPage))
  const usingLight = data?.family === lightFont
  const passage = useCallback((key: string, signal: AbortSignal) => loadPassage(key, signal, usingLight), [usingLight])
  function selectStyle(next: boolean) {
    try { localStorage.setItem(modeKey, next ? "light" : "madina") } catch { /* session only */ }
    setLight(next)
    setPicker(false)
    setAttempt(a => a + 1)
    setError(false)
  }
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const { night, setMode } = useMushafTheme()
  const [selectionAtTop, setSelectionAtTop] = useState(false)
  const [tools, setTools] = useState(false)
  const [drawerTab, setDrawerTab] = useState<DrawerTab | null>(null)
  const [chapterView, setChapterView] = useState(false)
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
  const isCurrentPageBookmarked = useMemo(
    () => bookmarks.some(b => b.page === page),
    [bookmarks, page]
  )
  const favoriteKeys = useMemo(() => new Set(favorites.map(f => f.verseKey)), [favorites])
  const allSelectedFavorited = useMemo(
    () => selected.length > 0 && selected.every(key => favoriteKeys.has(key)),
    [selected, favoriteKeys]
  )

  const [reciting, setReciting] = useState("")
  const [spoken, setSpoken] = useState<number | null>(null)
  const wordCount = useMemo(() => {
    if (!reciting || !data) return 0
    const words = data.rows.flatMap(row => row.words).filter(w => w.verseKey === reciting && w.char_type_name === "word")
    if (reciting === "15:7" && data.family === lightFont) return words.length + 1
    // A token split across two printed lines (13:37) keeps its API id and position.
    const distinct = words.filter((w, i) => !i || w.id !== words[i - 1].id)
    return distinct.every((w, i) => w.position === i + 1) ? distinct.length : 0
  }, [data, reciting])

  useLayoutEffect(() => {
    if (!spoken || !reciting) return
    const word = dialog.current?.querySelector<HTMLElement>('[data-speaking="true"]')
    if (!word) return
    const rect = word.getBoundingClientRect()
    if (rect.top < 0 || rect.bottom > window.innerHeight) word.scrollIntoView({ block: "center" })
  }, [spoken, reciting])
  const [focusedReading, setFocusedReading] = useState(false)

  function highlightVerse(key: string) {
    setSpoken(null)
    setReciting(key)
    if (!key) setFocusedReading(false)
  }
  const [selectionVersion, setSelectionVersion] = useState(0)
  const pageKeys = useMemo(() => Array.from(new Set(data?.rows.flatMap(row => row.words.map(w => w.verseKey)))), [data])

  async function followVerse(key: string, signal: AbortSignal) {
    let current = data
    if (!pageKeys.includes(key)) {
      const next = page + 1
      if (next > TOTAL_PAGES) throw new Error("End of mushaf")
      current = hybrid ? await readPage(next, signal, true) : renderedPageCache.get(next) ?? await readPage(next, signal)
      if (signal.aborted) return
      if (!current.rows.some(row => row.words.some(word => word.verseKey === key))) throw new Error("Page mismatch")
      if (!hybrid) renderedPageCache.set(next, current)
      setData(current)
      setPage(next)
    }
    setSelected([key])
  }

  useLayoutEffect(() => {
    if (!reciting) return
    const word = dialog.current?.querySelector<HTMLElement>(`[data-ayah="${reciting}"]`)
    if (!word) return
    const rect = word.getBoundingClientRect()
    if (rect.top < 0 || rect.bottom > window.innerHeight) word.scrollIntoView({ block: "center" })
    setSelectionAtTop(word.getBoundingClientRect().top > window.innerHeight * 0.58)
  }, [reciting, data])

  // Smart Reading Tracker: silently counts a page after MIN_READ_DWELL_MS of active,
  // visible reading on the page — never interrupts calm reading with per-page popups.
  useEffect(() => {
    pageElapsedMs.current = 0
    if (!data || drawerTab || verse || picker) return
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
  }, [page, data, drawerTab, verse, picker])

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
      if (active) {
        setOfflineStatus(status)
        if (hybrid && status.cachedPages === TOTAL_PAGES && !preference()) setLight(false)
      }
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
    window.dispatchEvent(new Event("widget-reading-page"))
  }, [page])

  function flashVerse(verseKey: string) {
    window.clearTimeout(flashTimer.current)
    setHighlightedVerse(verseKey)
    flashTimer.current = window.setTimeout(() => setHighlightedVerse(""), 3600)
  }

  function toggleAyah(key: string, y: number) {
    setSelectionVersion(value => value + 1)
    if (!selected.includes(key)) setSelectionAtTop(y > window.innerHeight * 0.65)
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

  function selectedRows() {
    return data?.rows.map(row => row.words.filter(word => selected.includes(word.verseKey))).filter(row => row.length) ?? []
  }

  async function exportSelection(mode: "text" | "copy-image") {
    if (!data || !selected.length) return
    try {
      if (mode === "copy-image") {
        const { copyVerseImage } = await import("./verse-image")
        const outcome = await copyVerseImage(selectedRows(), data.family, page)
        notify(
          outcome === "copied"
            ? "تم نسخ الصورة. الصقها في تطبيق يدعم الصور."
            : "تعذّر النسخ، فتم تنزيل الصورة."
        )
      } else {
        const texts = getSelectedVerseTexts()
        await navigator.clipboard.writeText(Array.from(texts.values()).join("\n"))
        notify("تم نسخ الآيات المحددة")
      }
    } catch {
      notify(
        mode === "text" ? "تعذّر النسخ، تحقّق من إذن الحافظة" :
          "تعذّر نسخ الصورة. حاول مجددًا.",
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
    if (hybrid) {
      const controller = new AbortController()
      const { signal } = controller
      // Keep the player mounted and the current page visible while switching.
      async function showPage() {
        if (!light) {
          try {
            const printed = renderedPageCache.get(page) ?? await readPage(page, signal)
            if (signal.aborted) return
            if (isGlyphFont(printed.family)) {
              renderedPageCache.set(page, printed)
              setData(printed)
              return
            }
          } catch { if (signal.aborted) return }
          notify("تعذّر تحميل خط المدينة. نعرض هذه الصفحة بالخط الخفيف.", true)
        }
        const local = await readPage(page, signal, true)
        if (!signal.aborted) setData(local)
      }
      showPage().catch(() => { if (!signal.aborted) setError(true) })
      return () => controller.abort()
    }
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
  }, [page, attempt, hybrid, light])

  useEffect(() => {
    if (!drawerTab && !verse) {
      dialog.current?.querySelector<HTMLElement>("[tabindex]")?.focus()
    }
  }, [page, drawerTab, verse])

  function go(next: number, highlightKey?: string) {
    if (!Number.isInteger(next) || next < 1 || next > TOTAL_PAGES) return
    setDrawerTab(null)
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
    setData(light ? undefined : renderedPageCache.get(next))
    setPage(next)
  }

  function back() {
    if (picker) return setPicker(false)
    if (chapterView) setChapterView(false)
    else if (verse) setVerse("")
    else if (focusedReading) setFocusedReading(false)
    else if (selected.length) setSelected([])
    else if (drawerTab) setDrawerTab(null)
    else if (tools) {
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
      dir="rtl" lang="ar"
      aria-label={t("المصحف")}
      className={night ? `${styles.reader} ${styles.night}` : styles.reader}
      onCancel={e => { e.preventDefault(); back() }}
      onKeyDown={e => {
        if (picker) return
        if (selected.length) {
          if ((e.target as HTMLElement).matches("select")) return
          if (reciting && e.key === "Enter" && (e.target as HTMLElement).matches("[tabindex]")) {
            e.preventDefault()
            setFocusedReading(value => !value)
            return
          }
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
          aria-label={drawerTab ? t("العودة للقراءة") : t("خروج من المصحف")}
        >
          <ArrowRight size={21} />
        </button>
      )}

      {verse && chapterView ? (
        <div className={styles.tafsirShell}>
          <div className={styles.tafsirTopBar}>
            <button type="button" className={styles.tafsirReturnBtn} onClick={back}>
              <ArrowRight size={18} />
              <span>{t("العودة لتفسير الآية")}</span>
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
          tabIndex={verse ? -1 : 0}
          aria-hidden={!!verse}
          aria-label={reciting ? t("المس الصفحة لإظهار أدوات التلاوة أو إخفائها") : "اضغط الوسط لإظهار أدوات القراءة أو إخفائها، أو اضغط مطوّلاً على أي آية للتفسير والنسخ"}
          onPointerDown={e => {
            cancelHold()
            held.current = false
            if (reciting) return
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
              toggleAyah(key, y)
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
            if (reciting) {
              setFocusedReading(value => !value)
              return
            }
            if (selected.length) {
              const key = (e.target as HTMLElement).closest<HTMLElement>("[data-ayah]")?.dataset.ayah
              if (key) toggleAyah(key, e.clientY)
              return
            }
            const x = e.clientX / window.innerWidth
            if (x < 0.25) go(page + 1)
            else if (x > 0.75) go(page - 1)
            else {
              setTools(value => !value)
            }
          }}
        >
          {isCurrentPageBookmarked && !reciting && (
            <button
              type="button"
              className={styles.pageRibbon}
              onClick={() => setDrawerTab("bookmarks")}
              aria-label={t("صفحة محفوظة في المراجع — عرض العلامات")}
              title={t("مرجع محفوظ")}
            >
              <BookmarkCheck size={18} />
            </button>
          )}
          {data ? (
            <>
              <header>
                <span>
                  الجزء <bdi>{toArabicNumeral(getJuzNumber(page))}</bdi>
                  <small className={styles.headerQuarter}> · {getQuarterLabel(currentQuarter)}</small>
                </span>
                {hybrid && <button type="button" className={styles.styleButton}
                  onPointerDown={event => event.stopPropagation()}
                  onTouchStart={event => event.stopPropagation()}
                  onClick={event => { event.stopPropagation(); setPicker(true) }}
                  aria-label={t("نمط عرض المصحف")}>
                  {usingLight ? t("الخفيف") : t("المدينة")} <ChevronDown size={14} />
                </button>}
                <span>{surahNames[Array.from(data.chapters.keys())[0]]}</span>
              </header>
              <Sheet
                data={data}
                page={page}
                spoken={usingLight && reciting === "15:7" && spoken === 2 ? 1 : reciting ? spoken : null}
                selected={reciting ? [reciting] : selected}
                favoriteKeys={favoriteKeys}
                highlightedVerse={highlightedVerse}
              />
              <PageNumber page={page} />
            </>
          ) : error ? (
            <div role="alert" className={styles.errorBox}>
              تعذّر تحميل الصفحة{" "}
              <button onClick={() => { setError(false); setAttempt(a => a + 1) }}>{t("إعادة المحاولة")}</button>
            </div>
          ) : (
            <p role="status">{t("جارٍ تحميل الصفحة…")}</p>
          )}
        </div>
      )}

      {verse && !chapterView && (
        <VerseTafsir night={night} verse={verse} move={setVerse} close={back} load={passage}
          openChapter={() => setChapterView(true)}
          read={() => { setVerse(""); go(getPageForVerse(verse), verse) }}
          favorite={favoriteKeys.has(verse)}
          toggle={text => {
            const [surahId, ayah] = verse.split(":").map(Number)
            if (favoriteKeys.has(verse)) return removeFavorite(verse)
            const entry = { verseKey: verse, page: getPageForVerse(verse), surahId, ayah, text, savedAt: Date.now() }
            const next = [entry, ...favorites]
            saveFavorites(next)
            setFavorites(next)
            notify("تمت الإضافة إلى المفضلة")
          }}
          copy={copyPlainText} />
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
          aria-label={t("تذكير لطيف بالخشوع — اضغط للإخفاء")}
        >
          <span className={styles.khushuVerse}>{khushuNote.verse}</span>
          <span className={styles.khushuBody}>{khushuNote.body}</span>
          <span className={styles.khushuProgress} aria-hidden="true" />
        </button>
      )}

      {/* PREMIUM VERSE SELECTION ACTION SHEET */}
      {!!selected.length && !verse && (
        <div className={`${styles.bar} ${styles.selectionSheet}`} hidden={focusedReading} data-top={selectionAtTop} role="group" aria-label={t("إجراءات الآيات المحددة")}>
          <VersePlayer key={selectionVersion} pageKeys={pageKeys} selected={selected}
            reciting={reciting} wordCount={wordCount} onWord={setSpoken}
            sheetAtTop={selectionAtTop} moveSheet={() => setSelectionAtTop(top => !top)}
            follow={followVerse} highlight={highlightVerse} notify={notify} close={() => setSelected([])} />
          <div className={styles.selectionActions}>
            <button type="button" onClick={() => openTafsirForVerse(selected[0])}>
              <BookOpenText />
              <span>{t("تفسير")}</span>
            </button>
            <button type="button" onClick={() => exportSelection("text")}>
              <Copy size={18} />
              <span>{t("نسخ")}</span>
            </button>
            <button type="button" onClick={() => exportSelection("copy-image")}>
              <Images />
              <span>{t("نسخ كصورة")}</span>
            </button>
            <button type="button" onClick={() => {
              if (!data) return
              const text = Array.from(getSelectedVerseTexts().values()).join("\n")
              const [surah, ayah] = selected[0].split(":").map(Number)
              openShare({
                title: selected.length === 1 ? "سورة " + surahNames[surah] + " · الآية " + toArabicNumeral(ayah) : "القرآن الكريم · صفحة " + toArabicNumeral(page),
                text: "", quote: text,
                mushaf: { rows: selectedRows(), family: data.family, page },
              })
            }}>
              <Share2 /><span>{t("مشاركة")}</span>
            </button>
            <button
              type="button"
              aria-pressed={allSelectedFavorited}
              className={allSelectedFavorited ? styles.favBtnActive : undefined}
              onClick={toggleSelectedFavorites}
            >
              <Heart size={18} fill={allSelectedFavorited ? "currentColor" : "none"} />
              <span>{allSelectedFavorited ? t("في المفضلة") : t("مفضلة")}</span>
            </button>
          </div>
        </div>
      )}

      {showTools && (
        <div className={`${styles.bar} ${styles.top}`} role="group" aria-label={t("أدوات القراءة")}>
          <button type="button" onClick={onExit} aria-label={t("خروج من المصحف")}>
            <ArrowRight />
          </button>
          <button
            type="button"
            className={styles.chapterBtn}
            onClick={() => setDrawerTab("surahs")}
            aria-label={t("فتح دليل السور والأرباع")}
          >
            <strong>{t("سورة")} {surahNames[currentSurahId]}</strong>
            <small>
              الجزء {toArabicNumeral(getJuzNumber(page))} · {getQuarterLabel(currentQuarter)}
            </small>
          </button>
          <button
            type="button"
            className={isCurrentPageBookmarked ? styles.bookmarkedBtn : undefined}
            onClick={toggleCurrentPageBookmark}
            aria-label={isCurrentPageBookmarked ? t("إزالة المرجع المحفوظ") : t("حفظ المرجع في هذه الصفحة")}
            title={isCurrentPageBookmarked ? t("إزالة المرجع") : t("حفظ المرجع")}
          >
            {isCurrentPageBookmarked ? <BookmarkCheck /> : <Bookmark />}
          </button>
          <button type="button" onClick={() => setDrawerTab("search")} aria-label={t("البحث في القرآن")}>
            <Search />
          </button>
          <button
            type="button"
            onClick={() => setMode(night ? "light" : "dark")}
            aria-label={night ? t("القراءة النهارية") : t("القراءة الليلية")}
          >
            {night ? <Sun /> : <Moon />}
          </button>
          <button type="button" onClick={() => setDrawerTab("surahs")} aria-label={t("الفهرس والأرباع والمفضلة")}>
            <List />
          </button>
        </div>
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
              renderedPageCache.clear()
              selectStyle(true)
              setOfflineStatus(await getOfflineCacheStatus())
              notify("حُذف تنزيل المدينة وبقي المصحف الخفيف وعلاماتك وآخر قراءة.")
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
      {picker && (
        <div className={styles.styleShade} onClick={() => setPicker(false)}>
          <section className={styles.stylePanel} role="dialog" aria-label={t("اختيار نمط العرض")} onClick={e => e.stopPropagation()}>
            <div><strong>{t("نمط عرض المصحف")}</strong><button type="button" autoFocus onClick={() => setPicker(false)} aria-label={t("إغلاق")}><X /></button></div>
            <p>{t("اختر الخط الأنسب لك. يُحفظ اختيارك تلقائيًا.")}</p>
            <button type="button" aria-pressed={light} onClick={() => selectStyle(true)}>
              <Feather /><span>{t("المصحف الخفيف")}<small>{t("جاهز للقراءة بدون إنترنت")}</small></span>{light && <CheckCircle2 />}
            </button>
            <button type="button" aria-pressed={!light} onClick={() => selectStyle(false)}>
              <BookOpenText /><span>{t("مصحف المدينة")}<small>{offlineStatus.cachedPages === TOTAL_PAGES ? t("محفوظ بالكامل") : t("تُحمّل الصفحات عند فتحها")}</small></span>{!light && <CheckCircle2 />}
            </button>
            {offlineStatus.cachedPages < TOTAL_PAGES && <button type="button" onClick={downloadingOffline ? pauseOfflineDownload : startOfflineDownload}>
              <Download size={18} />{downloadingOffline ? t("إيقاف التنزيل مؤقتًا") : t("تنزيل مصحف المدينة كاملًا")}
              <small>{toArabicNumeral(offlineStatus.cachedPages)} / ٦٠٤</small>
            </button>}
            <p>{t("مكان القراءة والعلامات محفوظة في النمطين")}</p>
            <button type="button" className={styles.resume} onClick={() => setPicker(false)}>{t("متابعة القراءة")}</button>
          </section>
        </div>
      )}
    </dialog>
  )
}
