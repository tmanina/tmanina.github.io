"use client"

import { useEffect, useLayoutEffect, useRef, useState } from "react"
import dynamic from "next/dynamic"
import { ArrowRight, ChevronLeft, ChevronRight, Copy, ImageDown, List, Moon, Sun, X } from "lucide-react"
import { FloatingToast } from "@/components/floating-toast"
import type { Verse } from "./types"
import type { PageWord } from "./verse-image"
import { getJuzNumber, surahNames, surahPages, TOTAL_PAGES, toArabicNumeral } from "./utils"
import { SurahHeading } from "./surah-heading"
import styles from "./text-mushaf.module.css"

const Tafsir = dynamic(() => import("@/components/mushaf-tafsir").then(m => m.MushafWithTafsir))
const fonts = new Map<number, FontFace>()

async function pageFont(page: number) {
  const family = "QCF2_" + page
  let font = fonts.get(page)
  if (!font) {
    font = new FontFace(family, `url(https://verses.quran.com/fonts/quran/hafs/v2/woff2/p${page}.woff2)`)
    fonts.set(page, font)
  }
  try {
    await font.load()
    document.fonts.add(font)
    return family
  } catch {
    fonts.delete(page)
    return "HafsPreview"
  }
}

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

async function fetchVerses(page: number, signal: AbortSignal) {
  const response = await fetch(
    `https://api.quran.com/api/v4/verses/by_page/${page}?words=true&word_fields=text_uthmani,text_imlaei,code_v1,code_v2,v1_page,v2_page&per_page=50`,
    { signal }
  )
  if (!response.ok) throw new Error()
  const data = await response.json()
  const verses: (Verse & { page_number: number })[] = data.verses
  if (!Array.isArray(verses) || !verses.length || data.pagination?.next_page) throw new Error()
  return verses
}

async function readPage(page: number, signal: AbortSignal) {
  const sources = [page]
  if (includeNext.has(page)) sources.push(page + 1)
  if (includePrevious.has(page)) sources.unshift(page - 1)
  const [responses, loadedFamily] = await Promise.all([
    Promise.all(sources.map(n => fetchVerses(n, signal))),
    pageFont(page),
    document.fonts.load("32px HafsPreview"),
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

function Sheet({ data, page, selected }: { data: Page; page: number; selected: string[] }) {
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
                  <span key={word.id} data-ayah={word.verseKey} data-selected={selected.includes(word.verseKey)}
                    data-glyph={qcf ? word.code_v2.replace(/ /g, "") : undefined} className={styles.word}>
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

export default function TextMushaf({ onExit }: { onExit: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const [page, setPage] = useState(1)
  const [data, setData] = useState<Page>()
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [night, setNight] = useState(() => document.documentElement.classList.contains("dark"))
  const [tools, setTools] = useState(false)
  const slider = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<number | null>(null)
  const displayedPage = preview ?? page
  const [menu, setMenu] = useState(false)
  const [verse, setVerse] = useState("")
  const [selected, setSelected] = useState<string[]>([])
  const [toast, setToast] = useState<{ message: string; error: boolean }>()
  const timer = useRef<number | undefined>(undefined)
  const held = useRef(false)
  const holdStart = useRef<{ x: number; y: number } | null>(null)
  const showTools = tools && !verse && !menu && !selected.length

  function cancelHold() {
    window.clearTimeout(timer.current)
  }

  useEffect(() => cancelHold, [])

  function toggleAyah(key: string) {
    setSelected(keys => keys.includes(key) ? keys.filter(k => k !== key) : [...keys, key])
  }

  async function exportSelection(image: boolean) {
    if (!data || !selected.length) return
    const rows = data.rows.map(row => row.words.filter(word => selected.includes(word.verseKey))).filter(row => row.length)
    try {
      if (image) {
        const { saveVerseImage } = await import("./verse-image")
        await saveVerseImage(rows, data.family, page)
      } else {
        const texts = new Map<string, string[]>()
        for (const word of rows.flat()) {
          if (!texts.has(word.verseKey)) texts.set(word.verseKey, [])
          texts.get(word.verseKey)!.push(word.text_uthmani)
        }
        await navigator.clipboard.writeText(Array.from(texts.values(), words => words.join(" ")).join("\n"))
      }
      setToast({ message: image ? "بدأ تنزيل الصورة" : "تم نسخ الآيات المحددة", error: false })
    } catch {
      setToast({ message: image ? "تعذّر حفظ الصورة" : "تعذّر النسخ، تحقّق من إذن الحافظة", error: true })
    }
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
    const controller = new AbortController()
    readPage(page, controller.signal).then(result => {
      if (!controller.signal.aborted) setData(result)
    }).catch(() => {
      if (!controller.signal.aborted) setError(true)
    })
    return () => controller.abort()
  }, [page, attempt])

  useEffect(() => {
    if (!menu && !verse && document.activeElement !== slider.current) {
      dialog.current?.querySelector<HTMLElement>("[tabindex]")?.focus()
    }
  }, [page, menu, verse])

  // Native change fires when the thumb is released. React onChange fires
  // on each input, so use it only to preview the destination page.
  useEffect(() => {
    const input = slider.current
    if (!input) return
    const commit = () => go(input.valueAsNumber)
    input.addEventListener("change", commit)
    return () => input.removeEventListener("change", commit)
  }, [showTools, page])

  function go(next: number) {
    if (!Number.isInteger(next) || next < 1 || next > TOTAL_PAGES) return
    setMenu(false)
    setPreview(null)
    if (page === next) return
    cancelHold()
    setSelected([])
    setError(false)
    setData(undefined)
    setPage(next)
  }

  function back() {
    if (selected.length) setSelected([])
    else if (verse) setVerse("")
    else if (menu) setMenu(false)
    else if (tools) {
      setPreview(null)
      setTools(false)
    }
    else onExit()
  }

  return (
    <dialog ref={dialog} dir="rtl" aria-label="مصحف المدينة النصّي" className={night ? `${styles.reader} ${styles.night}` : styles.reader}
      onCancel={e => { e.preventDefault(); back() }}
      onKeyDown={e => {
        if (selected.length) {
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c") {
            e.preventDefault()
            void exportSelection(false)
          }
          return
        }
        if (menu || verse || (e.target as HTMLElement).matches("input")) return
        if (e.key === "Enter" && (e.target as HTMLElement).matches("[tabindex]")) setTools(value => !value)
        if (e.key === "ArrowLeft") go(page + 1)
        if (e.key === "ArrowRight") go(page - 1)
        if (e.key === "Home") setMenu(true)
      }}>
      {!showTools && !selected.length && <button className={styles.back} onClick={back} aria-label={verse || menu ? "العودة للقراءة" : "خروج من المصحف"}>
        <ArrowRight size={21} />
      </button>}
      {verse ? <div className="h-full overflow-auto px-3 pt-12"><Tafsir initialVerse={verse} onBack={back} /></div> :
        <div key={page} className={styles.paper} tabIndex={0} aria-label="اضغط الوسط لإظهار أدوات القراءة أو إخفائها، أو استخدم مفتاح Home للفهرس"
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
          }}>
          {data ? <>
            <header>
              <span>الجزء <bdi>{toArabicNumeral(getJuzNumber(page))}</bdi></span>
              <span>{surahNames[Array.from(data.chapters.keys())[0]]}</span>
            </header>
            <Sheet data={data} page={page} selected={selected} />
            <div className={styles.folio} aria-live="polite"><span>{toArabicNumeral(page)}</span></div>
          </> : error ? <div role="alert">تعذّر تحميل الصفحة <button onClick={() => { setError(false); setAttempt(a => a + 1) }}>إعادة المحاولة</button></div>
            : <p role="status">جارٍ تحميل الصفحة…</p>}
        </div>}
      <FloatingToast isVisible={!!toast} message={toast?.message ?? ""} variant={toast?.error ? "error" : "success"}
        onClose={() => setToast(undefined)} autoCloseMs={1800} />
      {!!selected.length && (
        <div className={`${styles.bar} ${styles.selection}`} role="group" aria-label="الآيات المحددة">
          <button onClick={back} aria-label="إلغاء التحديد"><X /></button>
          <span aria-live="polite">المحدد {toArabicNumeral(selected.length)}</span>
          <button onClick={() => exportSelection(false)}><Copy /> نسخ</button>
          <button onClick={() => exportSelection(true)}><ImageDown /> حفظ صورة</button>
        </div>
      )}
      {showTools && <>
        <div className={`${styles.bar} ${styles.top}`} role="group" aria-label="أدوات القراءة">
          <button onClick={onExit} aria-label="خروج من المصحف"><ArrowRight /></button>
          <div className={styles.chapter}>
            {data && <strong>سورة {surahNames[Array.from(data.chapters.keys())[0]]}</strong>}
            <small>الجزء {toArabicNumeral(getJuzNumber(page))}</small>
          </div>
          <button onClick={() => setNight(value => !value)} aria-label={night ? "القراءة النهارية" : "القراءة الليلية"}>
            {night ? <Sun /> : <Moon />}
          </button>
          <button onClick={() => setMenu(true)} aria-label="الفهرس والتفسير"><List /></button>
        </div>
        <div className={`${styles.bar} ${styles.bottom}`} role="group" aria-label="تقليب الصفحات">
          <input ref={slider} type="range" dir="rtl" aria-label="انتقل إلى صفحة" min={1} max={TOTAL_PAGES}
            value={displayedPage} aria-valuetext={`صفحة ${displayedPage}`}
            style={{ backgroundImage: `linear-gradient(to left, var(--gold) ${(displayedPage - 1) * 100 / (TOTAL_PAGES - 1)}%, var(--track) 0)` }}
            onChange={e => setPreview(e.target.valueAsNumber)}
            onKeyDown={e => { if (e.key === "Escape") setPreview(null) }}
            onBlur={() => setPreview(null)}
          />
          <div className={styles.turn}>
            <button disabled={page === 1} onClick={() => go(page - 1)} aria-label="الصفحة السابقة">
              <ChevronRight /> السابقة
            </button>
            <button className={styles.number} onClick={() => setMenu(true)} aria-label="الانتقال برقم الصفحة">
              <b>{toArabicNumeral(displayedPage)}</b> من {toArabicNumeral(TOTAL_PAGES)}
            </button>
            <button disabled={page === TOTAL_PAGES} onClick={() => go(page + 1)} aria-label="الصفحة التالية">
              التالية <ChevronLeft />
            </button>
          </div>
        </div>
      </>}
      {menu && <div className={styles.overlay} onClick={() => setMenu(false)}>
        <section className="grid gap-3 rounded-2xl p-5 shadow-xl" onClick={e => e.stopPropagation()}>
          <h2 className="text-lg font-bold">الفهرس والتفسير</h2>
          <select aria-label="السورة" defaultValue="" onChange={e => go(surahPages[Number(e.target.value)])}>
            <option disabled value="">انتقل إلى سورة</option>
            {Object.entries(surahNames).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
          <form className="flex items-center gap-2" onSubmit={e => {
            e.preventDefault()
            go(Number(new FormData(e.currentTarget).get("page")))
          }}>
            <label>صفحة <input className="w-20" type="number" inputMode="numeric" name="page" required min={1} max={TOTAL_PAGES} defaultValue={page} /></label>
            <button>انتقال</button>
          </form>
          {data && Array.from(data.chapters).map(([id, key]) =>
            <button key={id} onClick={() => { setMenu(false); setVerse(key) }}>تفسير سورة {surahNames[id]}</button>)}
          <button onClick={back}>العودة للقراءة</button>
        </section>
      </div>}
    </dialog>
  )
}
