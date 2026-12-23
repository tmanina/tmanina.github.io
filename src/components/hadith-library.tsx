"use client"

import * as React from "react"
import { Layers, Bookmark, ChevronLeft, Heart, BookOpen, Search } from "lucide-react"
import styles from "@/components/hadith/reading.module.css"
import { HadithTopics } from "@/components/hadith/hadith-topics"
import { HadithCard, HadithReader } from "@/components/hadith/hadith-card"
import { Button } from "@/components/ui/button"
import {
  type HadithCollection,
  type HadithBook,
  type HadithItem,
  type SharhEntry,
  type ReviewedSharhEntry,
  type ReviewedSharhFile,
  type DorarApiResponse,
  type DorarSearchResult,
  COL_DESC,
  COL_INTRO_AR,
  LIMIT,
  DORAR_SEARCH_BASE_URL,
  DORAR_PROXY_URL,
  getFavs,
  toggleFav,
  hKey,
  normalizeArabic,
  normalizeGrade,
  arBookName,
  extractDorarHtmlResults,
  resolveSharhEntry,
} from "./hadith/hadith-utils"

interface HadithLibraryProps {
  startWithTopics?: boolean
  onBack: () => void
}

function sanitizeDorarHtml(html: string): string {
  if (typeof window === "undefined") return ""

  const parser = new DOMParser()
  const doc = parser.parseFromString(`<div>${html}</div>`, "text/html")
  const allowedTags = new Set([
    "DIV", "SPAN", "P", "BR", "B", "STRONG", "I", "EM", "U", "SMALL", "UL", "OL", "LI", "A",
  ])

  doc.body.querySelectorAll("*").forEach((element) => {
    if (!allowedTags.has(element.tagName)) {
      element.replaceWith(...Array.from(element.childNodes))
      return
    }

    Array.from(element.attributes).forEach((attribute) => {
      const name = attribute.name.toLowerCase()
      const value = attribute.value
      const isSafeLink =
        element.tagName === "A" &&
        name === "href" &&
        /^https:\/\/(?:www\.)?dorar\.net\//.test(value)
      const isSafeClass = name === "class" && /^[\w\s:-]+$/.test(value)

      if (isSafeLink) {
        element.setAttribute("target", "_blank")
        element.setAttribute("rel", "noopener noreferrer")
        return
      }

      if (!isSafeClass) {
        element.removeAttribute(attribute.name)
      }
    })
  })

  return doc.body.firstElementChild?.innerHTML || ""
}

function searchDorarByJsonp(query: string): Promise<DorarApiResponse> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") {
      reject(new Error("Dorar search is browser-only"))
      return
    }

    const callbackName = `tmaninaDorarCallback_${Date.now()}_${Math.random().toString(36).slice(2)}`
    const script = document.createElement("script")
    const cleanup = () => {
      delete (window as typeof window & Record<string, unknown>)[callbackName]
      script.remove()
    }
    const timeout = window.setTimeout(() => {
      cleanup()
      reject(new Error("Dorar search timed out"))
    }, 12000)

    ;(window as typeof window & Record<string, (data: DorarApiResponse) => void>)[callbackName] = (data) => {
      window.clearTimeout(timeout)
      cleanup()
      resolve(data)
    }

    script.src = `https://dorar.net/dorar_api.json?skey=${encodeURIComponent(query)}&callback=${encodeURIComponent(callbackName)}`
    script.async = true
    script.onerror = () => {
      window.clearTimeout(timeout)
      cleanup()
      reject(new Error("Dorar search failed"))
    }

    document.head.appendChild(script)
  })
}

async function searchDorarByProxy(query: string): Promise<DorarApiResponse> {
  const response = await fetch(`${DORAR_PROXY_URL}?skey=${encodeURIComponent(query)}`, {
    headers: { accept: "application/json" },
  })

  if (!response.ok) {
    throw new Error("Dorar proxy search failed")
  }

  return response.json() as Promise<DorarApiResponse>
}

async function searchDorar(query: string): Promise<DorarApiResponse> {
  try {
    return await searchDorarByProxy(query)
  } catch {
    return searchDorarByJsonp(query)
  }
}

export function DorarHadithSearch() {
  const [query, setQuery] = React.useState("")
  const [searchedQuery, setSearchedQuery] = React.useState("")
  const [results, setResults] = React.useState<DorarSearchResult[]>([])
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState("")

  const directSearchUrl = searchedQuery
    ? `${DORAR_SEARCH_BASE_URL}${encodeURIComponent(searchedQuery)}`
    : "https://dorar.net/hadith"

  const handleSearch = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = query.trim()
    if (trimmed.length < 2) {
      setError("اكتب كلمتين أو جزءًا واضحًا من الحديث للبحث.")
      setResults([])
      setSearchedQuery(trimmed)
      return
    }

    setLoading(true)
    setError("")
    setResults([])
    setSearchedQuery(trimmed)

    try {
      const data = await searchDorar(trimmed)
      const safeResults = extractDorarHtmlResults(data)
        .map((html, index) => ({
          id: `${Date.now()}-${index}`,
          html: sanitizeDorarHtml(html),
        }))
        .filter((item) => item.html.trim().length > 0)

      setResults(safeResults)
      if (safeResults.length === 0) {
        setError("لم تظهر نتائج من الدرر السنية لهذا البحث.")
      }
    } catch {
      setError("تعذر جلب النتائج داخل التطبيق الآن. افتح النتائج مباشرة في موقع الدرر من الزر التالي.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="mb-5 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="bg-[var(--action)] p-5 text-white">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="mb-1 text-xl font-extrabold">بحث الدرر السنية</h2>
            <p className="mb-0 text-sm leading-7 text-white/85">
              ابحث في الموسوعة الحديثية من الدرر السنية. إذا منع المصدر العرض داخل التطبيق، افتح النتائج مباشرة.
            </p>
          </div>
          <a
            href="https://dorar.net/article/389/%D8%AE%D8%AF%D9%85%D8%A9-%D9%88%D8%A7%D8%AC%D9%87%D8%A9-%D8%A7%D9%84%D9%85%D9%88%D8%B3%D9%88%D8%B9%D8%A9-%D8%A7%D9%84%D8%AD%D8%AF%D9%8A%D8%AB%D9%8A%D8%A9-API"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center rounded-full border border-white/25 bg-white/15 px-4 py-2 text-sm font-bold text-white transition hover:bg-white/25"
          >
            <i className="fas fa-link ms-2" />
            توثيق API
          </a>
        </div>
      </div>

      <div className="p-4">
        <form onSubmit={handleSearch} className="flex flex-col gap-3 md:flex-row">
          <label className="relative flex-1">
            <span className="sr-only">بحث في الدرر السنية</span>
            <i className="fas fa-search absolute start-4 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="h-12 w-full rounded-xl border border-input bg-background px-4 pe-4 ps-11 text-sm text-foreground outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
              placeholder="مثال: إنما الأعمال بالنيات"
            />
          </label>
          <Button type="submit" className="h-12 rounded-xl px-6" disabled={loading}>
            {loading ? (
              <>
                <span className="ms-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                محاولة العرض
              </>
            ) : (
              <>
                <i className="fas fa-magnifying-glass ms-2" />
                عرض داخل التطبيق
              </>
            )}
          </Button>
          <a
            href={query.trim() ? `${DORAR_SEARCH_BASE_URL}${encodeURIComponent(query.trim())}` : "https://dorar.net/hadith"}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-12 items-center justify-center rounded-xl border border-border bg-background px-5 text-sm font-bold text-foreground transition hover:bg-muted"
          >
            <i className="fas fa-arrow-up-right-from-square ms-2" />
            فتح في الدرر
          </a>
        </form>

        <p className="mt-3 mb-0 text-xs leading-6 text-muted-foreground">
          المصدر: مؤسسة الدرر السنية. يتم عرض النتائج عبر وسيط Cloudflare Worker مخصص للتطبيق، وزر “فتح في الدرر” يبقى المسار الموثوق دائمًا عند تعذر الجلب.
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm leading-7 text-amber-700 dark:text-amber-300">
            {error}
            {searchedQuery && (
              <a
                href={directSearchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ms-2 inline-flex font-bold underline"
              >
                فتح البحث في الدرر
              </a>
            )}
          </div>
        )}

        {results.length > 0 && (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-bold text-card-foreground">
                {results.length} نتيجة من الدرر السنية
              </span>
              <a
                href={directSearchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-bold text-amber-700 underline dark:text-amber-300"
              >
                عرض في المصدر
              </a>
            </div>
            {results.map((result, index) => (
              <article
                key={result.id}
                className="rounded-xl border border-border bg-background p-4 text-sm leading-8 text-foreground"
              >
                <div className="mb-2 inline-flex rounded-full bg-amber-500/10 px-3 py-1 text-xs font-bold text-amber-700 dark:text-amber-300">
                  نتيجة {index + 1}
                </div>
                <div
                  className="dorar-result-content"
                  dangerouslySetInnerHTML={{ __html: result.html }}
                />
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

export function HadithLibrary({ onBack, startWithTopics }: HadithLibraryProps) {
  const [screen, setScreen] = React.useState<"collections" | "books" | "hadiths" | "topics">(startWithTopics ? "topics" : "collections")

  const [collections, setCollections] = React.useState<HadithCollection[]>([])
  const [colLoading, setColLoading] = React.useState(false)
  const [colError, setColError] = React.useState(false)

  const [selCol, setSelCol] = React.useState<HadithCollection | null>(null)
  const [books, setBooks] = React.useState<HadithBook[]>([])
  const [booksLoading, setBooksLoading] = React.useState(false)
  const [booksError, setBooksError] = React.useState(false)

  const [selBook, setSelBook] = React.useState<HadithBook | null>(null)
  const [hadiths, setHadiths] = React.useState<HadithItem[]>([])
  const [totalInBook, setTotalInBook] = React.useState(0)
  const [offset, setOffset] = React.useState(0)
  const [hLoading, setHLoading] = React.useState(false)
  const [hError, setHError] = React.useState(false)
  const [loadingMore, setLoadingMore] = React.useState(false)

  const [search, setSearch] = React.useState("")
  const [favs, setFavs] = React.useState<Set<string>>(new Set())
  const [showFavs, setShowFavs] = React.useState(false)
  const [copied, setCopied] = React.useState<string | null>(null)
  const [perPage, setPerPage] = React.useState(10)
  const [page, setPage] = React.useState(1)
  const [sharhData, setSharhData] = React.useState<Record<string, SharhEntry>>({})
  const [riyadSharhData, setRiyadSharhData] = React.useState<Record<string, ReviewedSharhEntry>>({})
  const [sharhPool, setSharhPool] = React.useState<string[]>([])
  const [reading, setReading] = React.useState<HadithItem | null>(null)
  const [translated, setTranslated] = React.useState(false)
  const [lastKey, setLastKey] = React.useState("")
  const readingTop = React.useRef<HTMLDivElement>(null)
  const listScroll = React.useRef(0)
  const lastPositionKey = selBook ? `tmanina.hadith.position.${selBook.collection}.${selBook.bookNumber}` : ""

  React.useEffect(() => {
    if (!lastPositionKey) return
    try { setLastKey(localStorage.getItem(lastPositionKey) || "") }
    catch { setLastKey("") }
  }, [lastPositionKey])

  React.useEffect(() => {
    if (!reading) return
    readingTop.current?.focus({ preventScroll: true })
    readingTop.current?.scrollIntoView({ block: "start", behavior: "instant" })
    const key = hKey(reading)
    setLastKey(key)
    try { localStorage.setItem(lastPositionKey, key) }
    catch { /* Keep the current session usable when storage is unavailable. */ }
  }, [reading, lastPositionKey])
  const [showOnlyWithSharh, setShowOnlyWithSharh] = React.useState(false)

  React.useEffect(() => {
    setColLoading(true)
    fetch("https://api.islamic.app/v1/hadith/collections")
      .then((r) => r.json())
      .then((d) => {
        const list: HadithCollection[] = d?.data || []
        setCollections(list.filter((c) => c.totalAvailable > 0 && c.hasBooks))
        setColLoading(false)
      })
      .catch(() => { setColError(true); setColLoading(false) })
  }, [])

  React.useEffect(() => { setFavs(getFavs()) }, [])

  React.useEffect(() => {
    fetch("/data/sharh.json")
      .then((r) => r.json())
      .then((d) => setSharhData(d || {}))
      .catch(() => {})
  }, [])

  React.useEffect(() => {
    fetch("/data/riyad-uthaymeen-shamela-final.json")
      .then((r) => r.json())
      .then((d: ReviewedSharhFile) => {
        setRiyadSharhData(d?.entries || {})
        setSharhPool(d?.sharhPool || [])
      })
      .catch(() => {})
  }, [])

  const loadBooks = React.useCallback((slug: string) => {
    setBooksLoading(true)
    setBooksError(false)
    fetch(`https://api.islamic.app/v1/hadith/collections/${slug}/books`)
      .then((r) => r.json())
      .then((d) => { setBooks(d?.data || []); setBooksLoading(false) })
      .catch(() => { setBooksError(true); setBooksLoading(false) })
  }, [])

  const loadHadiths = React.useCallback(async (slug: string, bookNum: string, off: number, append = false) => {
    if (append) setLoadingMore(true)
    else setHLoading(true)
    setHError(false)

    try {
      const r = await fetch(
        `https://api.islamic.app/v1/hadith/collections/${slug}/books/${bookNum}/hadiths?limit=${LIMIT}&offset=${off}`
      )
      const d = await r.json()
      const data = d?.data
      if (!data) throw new Error()
      const items: HadithItem[] = data.hadiths || []
      setHadiths((prev) => (append ? [...prev, ...items] : items))
      setTotalInBook(data.total)
      setOffset(off + items.length)
      return items
    } catch {
      if (!append && slug === "bukhari") {
        try {
          const r2 = await fetch("/data/bukhari.json")
          const d2 = await r2.json()
          const local: { hadith_number: number; page: number; text: string }[] = d2?.hadiths || []
          const converted: HadithItem[] = local.map((h) => ({
            collection: "bukhari", bookNumber: bookNum, hadithNumber: String(h.hadith_number),
            chapterTitle: { en: null, ar: null },
            ar: { text: h.text, grades: [] },
            en: { text: "", grades: [] },
          }))
          setHadiths(converted)
          setTotalInBook(converted.length)
          setOffset(converted.length)
          setHError(false)
        } catch { setHError(true) }
      } else {
        setHError(true)
      }
    } finally {
      if (append) setLoadingMore(false)
      else setHLoading(false)
    }
  }, [])

  React.useEffect(() => {
    if (!selBook) return
    setPage(1); setSearch(""); setShowFavs(false)
    loadHadiths(selBook.collection, selBook.bookNumber, 0, false)
  }, [selBook, loadHadiths])

  // Wrapper that captures current state for resolveSharhEntry
  const getSharhEntry = React.useCallback(
    (h: HadithItem): SharhEntry | ReviewedSharhEntry | null => {
      return resolveSharhEntry(h, riyadSharhData, sharhData, sharhPool)
    },
    [riyadSharhData, sharhData, sharhPool]
  )

  const filtered = React.useMemo(() => {
    let items = hadiths
    if (search.trim()) {
      const q = normalizeArabic(search.trim().toLowerCase())
      items = items.filter(
        (h) =>
          h.hadithNumber.includes(q) ||
          normalizeArabic((h.ar?.text || "")).includes(q) ||
          (h.en?.text || "").toLowerCase().includes(q)
      )
    }
    if (showFavs) items = items.filter((h) => favs.has(hKey(h)))
    if (showOnlyWithSharh) items = items.filter((h) => getSharhEntry(h) !== null)
    return items
  }, [hadiths, search, favs, showFavs, showOnlyWithSharh, getSharhEntry])

  const totalPages = Math.ceil(filtered.length / perPage)
  const currentPage = Math.min(page, Math.max(1, totalPages))
  const paged = filtered.slice((currentPage - 1) * perPage, currentPage * perPage)
  const hasMore = offset < totalInBook

  const handleCopy = async (key: string, text: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(key); setTimeout(() => setCopied(null), 2000) }
    catch { /* */ }
  }

  const handleFav = (h: HadithItem) => { const n = toggleFav(hKey(h)); setFavs(new Set(n)) }

  const pickCollection = (c: HadithCollection) => {
    setSelCol(c); setBooks([]); loadBooks(c.slug); setScreen("books")
  }

  const pickBook = (b: HadithBook) => {
    setHadiths([]); setTotalInBook(0); setOffset(0); setLastKey("")
    setPage(1); setSearch(""); setShowFavs(false); setShowOnlyWithSharh(false)
    setSelBook(b); setScreen("hadiths")
  }

  const backToCols = () => { setSelCol(null); setScreen("collections") }

  const backToBooks = () => {
    setSelBook(null); setSearch(""); setPage(1); setShowFavs(false); setScreen("books")
  }

  if (screen === "topics") {
    return <HadithTopics onBack={backToCols} favs={favs} copied={copied} onFavorite={handleFav} onCopy={handleCopy} />
  }

  // --- Collections screen ---
  if (screen === "collections") {
    return (
      <div className="animate__animated animate__fadeIn">
        <Button onClick={onBack} variant="outline" className="rounded-full mb-4">
          <i className="fas fa-arrow-right ms-2" /> رجوع للمكتبة
        </Button>
        <div className="text-center mb-6">
          <div className="rounded-2xl p-8 text-white mb-6" style={{ background: "var(--ink)" }}>
            <i className="fas fa-book-open text-5xl mb-3 opacity-75 block" />
            <h1 className="text-2xl font-bold">الموسوعة الحديثية الكبرى</h1>
            <p className="opacity-90">كتب الحديث النبوي الشريف والشروح الموثقة وبحث الدرر السنية</p>
          </div>
        </div>
        <button type="button" onClick={() => setScreen("topics")}
          className={`${styles.topicBanner} mb-5 flex w-full items-center gap-3 rounded-2xl p-4 text-start shadow-sm sm:p-6`}>
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/10 text-white dark:text-[var(--ornament)]"><Layers /></span>
          <span className="flex-1">
            <strong className="block text-lg font-extrabold leading-8 text-white dark:text-[var(--ornament)]">الأحاديث حسب الموضوع</strong>
            <span className="text-[15px] leading-7">تصفّح التصنيفات وابحث في أحاديث HadeethEnc</span>
          </span>
          <ChevronLeft className="shrink-0" />
        </button>
        <DorarHadithSearch />
        {colLoading ? (
          <div className="text-center py-12">
            <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-muted-foreground">جاري تحميل قائمة الكتب...</p>
          </div>
        ) : colError ? (
          <div className="text-center py-12 text-muted-foreground">
            <i className="fas fa-exclamation-triangle text-4xl mb-3 block" />
            <p>تعذر تحميل قائمة الكتب</p>
            <p className="text-sm">يرجى المحاولة لاحقاً</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {collections.map((col) => {
              const isForty = col.slug === "forty"
              const isRiyad = col.slug === "riyadussalihin"
              return (
                <div
                  key={col.slug}
                  className="rounded-2xl overflow-hidden shadow-md bg-card border border-border cursor-pointer transition-all duration-300 hover:-translate-y-2 hover:shadow-xl"
                  onClick={() => pickCollection(col)}
                >
                  <div className="p-6 text-white text-center relative" style={{ background: "var(--action)" }}>
                    {isForty && (
                      <span className="absolute top-3 end-3 bg-white/25 text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full backdrop-blur-sm">
                        شرح كامل وفوائد
                      </span>
                    )}
                    {isRiyad && (
                      <span className="absolute top-3 end-3 bg-white/25 text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full backdrop-blur-sm">
                        شرح ابن عثيمين
                      </span>
                    )}
                    <div className="rounded-full flex items-center justify-center mx-auto mb-3" style={{ width: "72px", height: "72px", backgroundColor: "rgba(255,255,255,0.2)", backdropFilter: "blur(10px)" }}>
                      <i className="fas fa-book text-2xl" />
                    </div>
                    <h3 className="text-xl font-bold mb-1">{isForty ? "الأربعون النووية والقدسية" : col.name.ar}</h3>
                    <p className="text-sm opacity-90">{COL_DESC[col.slug] || col.name.ar}</p>
                  </div>
                  <div className="p-4 text-center">
                    <p className="text-sm text-muted-foreground mb-2">
                      <i className="fas fa-list ms-1" />{col.totalAvailable.toLocaleString()} حديث
                    </p>
                    <button
                      className="px-5 py-2 rounded-full border font-semibold text-sm transition-all shadow-sm hover:shadow-md"
                      style={{ background: "hsl(var(--background))", color: "hsl(var(--foreground))", border: "1px solid hsl(var(--border))" }}
                      type="button"
                    >
                      <i className="fas fa-book-open ms-2" />تصفح الأحاديث
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  // --- Books screen ---
  if (screen === "books") {
    return (
      <div className="animate__animated animate__fadeIn">
        <Button onClick={backToCols} variant="outline" className="rounded-full mb-4">
          <i className="fas fa-arrow-right ms-2" /> رجوع للمجموعات
        </Button>
        {selCol && (
          <div className="rounded-2xl p-6 text-white mb-6 text-center" style={{ background: "var(--action)" }}>
            <h2 className="text-xl font-bold mb-1">{selCol.name.ar}</h2>
            <p className="opacity-90 text-sm">{COL_DESC[selCol.slug] || selCol.name.ar}</p>
            <p className="opacity-80 text-xs mt-1">{selCol.totalAvailable.toLocaleString()} حديث</p>
            {COL_INTRO_AR[selCol.slug] && (
              <p className="opacity-70 text-xs mt-2 leading-relaxed max-w-xl mx-auto">{COL_INTRO_AR[selCol.slug]}</p>
            )}
          </div>
        )}
        {booksLoading ? (
          <div className="text-center py-12">
            <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-muted-foreground">جاري تحميل الكتب...</p>
          </div>
        ) : booksError ? (
          <div className="text-center py-12 text-muted-foreground">
            <i className="fas fa-exclamation-triangle text-4xl mb-3 block" />
            <p>تعذر تحميل قائمة الكتب</p>
          </div>
        ) : books.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <i className="fas fa-book text-4xl mb-3 block" />
            <p>لا توجد كتب متاحة في هذه المجموعة</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
            {books.map((b) => {
              return (
                <div
                  key={b.bookNumber}
                  className="rounded-2xl overflow-hidden shadow-sm bg-card border border-border cursor-pointer transition-all duration-200 hover:-translate-y-1 hover:shadow-lg"
                  onClick={() => pickBook(b)}
                >
                  <div className="p-4 text-white text-center" style={{ background: "var(--action)" }}>
                    <h4 className="font-bold text-lg mb-0.5">{arBookName(b)}</h4>
                  </div>
                  <div className="p-3 text-center">
                    <p className="text-xs text-muted-foreground">
                      {b.hadithCount} حديث
                      {b.hadithStartNumber > 0 && (
                        <span> (رقم {b.hadithStartNumber} – {b.hadithEndNumber})</span>
                      )}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  // --- Hadiths screen ---
  const col = selCol!
  const bookName = arBookName(selBook!)
  const last = filtered.find(h => hKey(h) === lastKey)
  const surface = `${styles.surface} mx-auto -my-1 max-w-3xl rounded-3xl p-2 sm:p-5`
  const toolsFor = (item: HadithItem) => ({
    item, entry: getSharhEntry(item), favorite: favs.has(hKey(item)), copied: copied === hKey(item),
    onFavorite: () => handleFav(item),
    onCopy: () => handleCopy(hKey(item), item.ar?.text || item.en?.text || ""),
  })
  const openReader = (item: HadithItem) => {
    listScroll.current = window.scrollY
    setReading(item)
  }
  if (reading) {
    const index = hadiths.indexOf(reading)
    const closeReader = () => {
      setReading(null)
      window.requestAnimationFrame(() => window.scrollTo({ top: listScroll.current, behavior: "instant" }))
    }
    const next = async () => {
      if (hadiths[index + 1]) setReading(hadiths[index + 1])
      else if (hasMore && !loadingMore) {
        const items = await loadHadiths(col.slug, selBook!.bookNumber, offset, true)
        if (items?.length) setReading(current => current === reading ? items[0] : current)
      }
    }
    return (
      <div className="-mx-3 sm:mx-0">
        <div ref={readingTop} tabIndex={-1} className={`${surface} scroll-mt-16 outline-none`}>
          <HadithReader {...toolsFor(reading)} book={bookName} position={index + 1} total={totalInBook}
            translated={translated} onTranslate={() => setTranslated(v => !v)} onBack={closeReader}
            onPrevious={index > 0 ? () => setReading(hadiths[index - 1]) : undefined}
            onNext={!loadingMore && (index + 1 < hadiths.length || hasMore) ? next : undefined} />
          {loadingMore && <p role="status">جاري تحميل الأحاديث...</p>}
          {hError && <p role="status">تعذّر تحميل المزيد من الأحاديث. حاول مرة أخرى.</p>}
        </div>
      </div>
    )
  }
  return (
    <div className="-mx-3 sm:mx-0">
      <div className={surface}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <Button onClick={backToBooks} variant="outline" className="rounded-full border-[var(--edge)] text-[var(--accent-ink)]">رجوع للكتب</Button>
          <button type="button" onClick={backToCols} className="min-h-11 font-semibold text-[var(--accent-ink)]">{col.name.ar}</button>
        </div>
        <h2 className="mb-4 text-center text-2xl font-extrabold">{bookName}</h2>
        <div className="mb-4 flex flex-wrap gap-2">
          <label className="flex min-h-11 min-w-0 basis-full items-center gap-2 rounded-xl border border-[var(--edge)] bg-[hsl(var(--card))] px-3 sm:flex-1">
            <Search size={18} />
            <input type="search" aria-label="بحث في الأحاديث" className="w-full min-w-0 bg-transparent text-base" placeholder="ابحث برقم الحديث أو النص..." value={search}
              onChange={e => { setSearch(e.target.value); setPage(1) }} />
          </label>
          <button type="button" aria-pressed={showFavs} onClick={() => { setShowFavs(!showFavs); setPage(1) }}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--edge)] px-3 font-bold aria-pressed:bg-[var(--accent-ink)] aria-pressed:text-[hsl(var(--card))] sm:flex-none">
            <Heart size={18} />المفضلة
          </button>
          <button type="button" aria-pressed={showOnlyWithSharh} onClick={() => { setShowOnlyWithSharh(!showOnlyWithSharh); setPage(1) }}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--edge)] px-3 font-bold aria-pressed:bg-[var(--accent-ink)] aria-pressed:text-[hsl(var(--card))] sm:flex-none">
            <BookOpen size={18} />بشرح
          </button>
        </div>

        {!hLoading && filtered.length > 0 && !hError && (
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm text-[var(--accent-ink)]">
              {filtered.length} من {totalInBook} نتيجة{showFavs && ` - ${favs.size} مفضلة`}
            </span>
            <select
              aria-label="عدد الأحاديث في الصفحة" className="rounded-xl border border-[var(--edge)] bg-[hsl(var(--card))] px-3 py-2"
              value={perPage}
              onChange={(e) => { setPerPage(Number(e.target.value)); setPage(1) }}
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>
        )}

        {hLoading && hadiths.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-muted-foreground">جاري تحميل الأحاديث...</p>
          </div>
        ) : hError && hadiths.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <i className="fas fa-exclamation-triangle text-4xl mb-3 block" />
            <p>تعذر تحميل الأحاديث</p>
            <p className="text-sm">يرجى المحاولة لاحقاً</p>
          </div>
        ) : paged.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <i className="fas fa-search text-4xl mb-3 block" />
            <p>لا توجد نتائج للبحث</p>
          </div>
        ) : (
          <>
            {last && (
              <button type="button" onClick={() => openReader(last)}
                className="mb-4 flex w-full items-center gap-2 rounded-2xl border border-[var(--edge)] bg-gradient-to-bl from-[var(--sand)] to-[#e8dac1] p-3 text-start text-[var(--accent-ink)] dark:to-[#211c14] sm:gap-4 sm:p-5">
                <Bookmark size={23} className="shrink-0" fill="currentColor" />
                <span className="min-w-0 flex-1">
                  <strong className="block leading-7">استكمال القراءة من حديث رقم {last.hadithNumber}</strong>
                  <span className="block truncate text-sm leading-7">{last.ar?.text || last.en?.text}</span>
                </span>
                <span className="inline-flex items-center rounded-xl bg-[hsl(var(--card))] px-2 py-2 text-sm font-bold">استكمال<ChevronLeft size={16} /></span>
              </button>
            )}
            <div className="space-y-3">
              {paged.map(item => (
                <HadithCard key={hKey(item)} {...toolsFor(item)} last={hKey(item) === lastKey} onRead={() => openReader(item)} />
              ))}
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-3 mt-6">
                <Button variant="outline" size="sm" className="rounded-full" onClick={() => setPage(currentPage - 1)} disabled={currentPage <= 1}>
                  <i className="fas fa-chevron-right ms-1" /> السابق
                </Button>
                <span className="text-sm text-muted-foreground">{currentPage} من {totalPages}</span>
                <Button variant="outline" size="sm" className="rounded-full" onClick={() => setPage(currentPage + 1)} disabled={currentPage >= totalPages}>
                  التالي <i className="fas fa-chevron-left ms-1" />
                </Button>
              </div>
            )}

            {hasMore && !hLoading && (
              <div className="text-center mt-6">
                <Button
                  variant="outline"
                  className="rounded-full"
                  onClick={() => loadHadiths(col.slug, selBook!.bookNumber, offset, true)}
                  disabled={loadingMore}
                >
                  {loadingMore ? (
                    <><div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin ms-2" />جاري التحميل...</>
                  ) : (
                    <><i className="fas fa-plus ms-2" />عرض المزيد ({totalInBook - offset} متبقي)</>
                  )}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
