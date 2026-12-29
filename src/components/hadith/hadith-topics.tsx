import { useBackStep } from "@/components/use-back-step"
import * as React from "react"
import { ArrowRight, BookOpen, BookMarked, ChevronLeft, Heart, Layers, Library, MoonStar, ScrollText, Search, Sparkles, Users } from "lucide-react"
import { HadithCard, HadithReader } from "./hadith-card"
import { hKey, normalizeArabic, type HadithItem } from "./hadith-utils"
import { getTopics, getTopicPage, getTranslation, PAGE_SIZE, searchHadiths, type Selection, type Topic, type TopicHadith } from "./hadeethenc"
import styles from "./reading.module.css"

const icons = [BookOpen, ScrollText, MoonStar, Library, Sparkles, Users, BookMarked]
const panel = "rounded-2xl border border-[var(--edge)] bg-[hsl(var(--card))]"
const control = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--sand)] px-3 font-bold text-[var(--accent-ink)] disabled:opacity-50"
const ar = (n: number) => n.toLocaleString("ar-EG")

interface Props {
  onBack: () => void
  favs: Set<string>
  copied: string | null
  onFavorite: (item: HadithItem) => void
  onCopy: (key: string, text: string) => void
}

interface Results {
  selection: Selection
  page: number
  rows: TopicHadith[]
  total: number
}

export function HadithTopics({ onBack, favs, copied, onFavorite, onCopy }: Props) {
  const [topics, setTopics] = React.useState<Topic[]>([])
  const [trail, setTrail] = React.useState<Topic[]>([])
  const [query, setQuery] = React.useState("")
  const [results, setResults] = React.useState<Results | null>(null)
  const [index, setIndex] = React.useState<number | null>(null)
  const [translated, setTranslated] = React.useState(false)
  const [translation, setTranslation] = React.useState("")
  const [translationError, setTranslationError] = React.useState(false)
  const [last, setLast] = React.useState("")
  const [pending, setPending] = React.useState(false)
  const [retry, setRetry] = React.useState<null | (() => void)>(null)
  const request = React.useRef<AbortController | null>(null)
  const top = React.useRef<HTMLDivElement>(null)
  const listPosition = React.useRef(0)
  const selected = trail[trail.length - 1]
  const current = index === null ? undefined : results?.rows[index]
  const number = current?.item.hadithNumber
  const phrase = query.trim()
  const matches = topics.filter(t => phrase
    ? normalizeArabic(t.title).includes(normalizeArabic(phrase))
    : t.parent_id === (selected?.id ?? null))

  const scrollTop = React.useCallback(() => {
    top.current?.scrollIntoView({ behavior: "instant", block: "start" })
  }, [])

  const run = React.useCallback(function execute(task: (signal: AbortSignal) => Promise<void>) {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setPending(true)
    setRetry(null)
    task(controller.signal).catch(() => {
      if (!controller.signal.aborted) setRetry(() => () => execute(task))
    }).finally(() => {
      if (!controller.signal.aborted) setPending(false)
    })
  }, [])

  React.useEffect(() => {
    try { setLast(localStorage.getItem("tmanina.hadith.position.hadeethenc.ar") || "") } catch { /* Session only. */ }
    run(async signal => {
      const list = await getTopics(signal)
      if (!signal.aborted) setTopics(list)
    })
    return () => request.current?.abort()
  }, [run])

  React.useEffect(() => {
    if (topics.length || results) scrollTop()
  }, [topics, results, scrollTop])

  React.useEffect(() => {
    if (!number) return
    scrollTop()
    setLast(number)
    try { localStorage.setItem("tmanina.hadith.position.hadeethenc.ar", number) } catch { /* Session only. */ }
  }, [number, scrollTop])

  React.useEffect(() => {
    if (!number || !current?.english || !translated || translation) return
    const controller = new AbortController()
    getTranslation(number, controller.signal).then(text => {
      if (!controller.signal.aborted) setTranslation(text)
    }).catch(() => {
      if (!controller.signal.aborted) setTranslationError(true)
    })
    return () => controller.abort()
  }, [number, current, translated, translation])

  function read(next: number | null) {
    setTranslation("")
    setTranslationError(false)
    setIndex(next)
  }

  function back() {
    request.current?.abort()
    setPending(false)
    setRetry(null)
    if (current) {
      read(null)
      window.requestAnimationFrame(() => window.scrollTo({ top: listPosition.current, behavior: "instant" }))
    } else if (results) {
      setResults(null)
      scrollTop()
    } else if (trail.length) {
      setTrail(trail.slice(0, -1))
      scrollTop()
    } else onBack()
  }

  useBackStep(!!current || !!results || !!trail.length || pending, back, 2)

  function load(selection: Selection | string, page = 1, edge?: "first" | "last") {
    run(async signal => {
      const target = typeof selection === "string"
        ? { title: `نتائج «${selection}»`, ids: await searchHadiths(selection, signal) }
        : selection
      const data = await getTopicPage(target, page, signal)
      if (signal.aborted) return
      setResults({ ...data, selection: target, page })
      read(edge && data.rows.length ? (edge === "first" ? 0 : data.rows.length - 1) : null)
      scrollTop()
    })
  }

  function choose(topic: Topic) {
    if (!topics.some(t => t.parent_id === topic.id)) {
      load({ topic })
      return
    }
    setQuery("")
    setTrail([...trail, topic])
    scrollTop()
  }

  const tools = ({ item, entry }: TopicHadith) => ({
    item, entry, favorite: favs.has(hKey(item)), copied: copied === hKey(item),
    onFavorite: () => onFavorite(item), onCopy: () => onCopy(hKey(item), item.ar.text),
  })
  const title = results && ("topic" in results.selection ? results.selection.topic.title : results.selection.title)
  const start = results ? (results.page - 1) * PAGE_SIZE : 0
  const saved = [...favs].flatMap(key => typeof key === "string" && /^hadeethenc:ar:\d+$/.test(key) ? [key.split(":")[2]] : [])
  const status = pending ? <p role="status" className="py-4 text-center">جاري التحميل…</p>
    : retry ? <div role="status" className="space-y-3 py-4 text-center"><p>تعذّر تحميل البيانات من الموسوعة.</p><button className={control} onClick={retry}>إعادة المحاولة</button></div> : null

  return (
    <div className="-mx-3 sm:mx-0">
      <div ref={top} className={`${styles.surface} ${!results ? styles.topicDirectory : ""} mx-auto max-w-3xl scroll-mt-16 space-y-4 rounded-3xl p-2 sm:p-5`}>
        {!current && (
          <div className="flex flex-wrap items-center justify-between gap-2 max-[370px]:[&>button]:px-2 max-[370px]:[&>button]:text-sm">
            <button className={control} onClick={back}><ArrowRight size={18} />{results || trail.length ? "رجوع للتصنيفات" : "رجوع للموسوعة"}</button>
            <button className={control} onClick={() => load({ ids: saved, title: "مفضلة التصنيفات" })}><Heart size={17} />المفضلة ({ar(saved.length)})</button>
          </div>
        )}
        {!results ? (
          <>
            <div className={`${styles.topicBanner} rounded-2xl p-4 sm:p-6`}>
              <div className="mb-3 flex items-center gap-2 text-white dark:text-[var(--ornament)]"><Layers size={22} /><h2 className="text-xl font-extrabold">الأحاديث حسب الموضوع</h2></div>
              <form className="flex gap-2" onSubmit={event => { event.preventDefault(); if (phrase.length >= 3) load(phrase) }}>
                <input type="search" maxLength={120} aria-label="البحث في التصنيفات والأحاديث" placeholder="ابحث بكلمة أو عبارة" className="min-w-0 flex-1 rounded-xl bg-[hsl(var(--card))] px-3 py-2 text-base text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground))]"
                  value={query} onChange={event => setQuery(event.target.value)} />
                <button disabled={phrase.length < 3 || pending} className="inline-flex min-h-12 items-center gap-1 rounded-xl bg-[var(--ornament)] px-3 font-bold text-[var(--ink)] disabled:opacity-80"><Search size={17} />بحث</button>
              </form>
              <p className="mt-2 text-sm leading-6">اكتب لتصفية التصنيفات، أو اضغط «بحث» للبحث في نصوص الأحاديث بثلاثة أحرف على الأقل.</p>
            </div>
            {selected && !phrase && (
              <button className={`${panel} flex w-full items-center justify-between gap-2 p-4 text-start font-bold`} onClick={() => load({ topic: selected })}>
                عرض أحاديث {selected.title} ({ar(Number(selected.hadeeths_count))})<ChevronLeft className="shrink-0" size={20} />
              </button>
            )}
            {status}
            {!pending && (
              <div className="grid gap-3 sm:grid-cols-2">
                {matches.map(topic => {
                  const Icon = icons[Number(topic.id) - 1] || BookOpen
                  return (
                    <button key={topic.id} onClick={() => choose(topic)} className={`${panel} flex items-center gap-3 p-3 text-start shadow-sm transition hover:border-[var(--accent-ink)] sm:p-4`}>
                      <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[var(--sand)] text-[var(--accent-ink)]"><Icon size={23} /></span>
                      <span className="flex-1"><strong className="block text-[17px] leading-7">{topic.title}</strong><span className="text-sm text-[var(--accent-ink)]">{ar(Number(topic.hadeeths_count))} حديث</span></span>
                      <ChevronLeft size={18} />
                    </button>
                  )
                })}
                {!matches.length && phrase && <p className="p-2">لا يوجد تصنيف بهذا الاسم. جرّب البحث في الأحاديث.</p>}
              </div>
            )}
          </>
        ) : current && index !== null ? (
          <>
            <HadithReader {...tools(current)} book={title || "الموسوعة"} position={start + index + 1} total={results.total} onBack={back}
              translated={translated} onTranslate={() => { setTranslationError(false); setTranslated(!translated) }}
              translationAvailable={current.english} translationText={translation} translationError={translationError}
              onPrevious={pending || start + index === 0 ? undefined : () => index ? read(index - 1) : load(results.selection, results.page - 1, "last")}
              onNext={pending || start + index + 1 >= results.total ? undefined : () => index + 1 < results.rows.length ? read(index + 1) : load(results.selection, results.page + 1, "first")} />
            {status}
          </>
        ) : (
          <>
            <h2 className="text-xl font-bold leading-9 [overflow-wrap:anywhere]">{title} · {ar(results.total)}</h2>
            {results.rows.map((row, i) => (
              <HadithCard book={title || "الموسوعة"} key={row.item.hadithNumber} {...tools(row)} last={last === row.item.hadithNumber}
                onRead={() => { request.current?.abort(); setPending(false); setRetry(null); listPosition.current = window.scrollY; read(i) }} />
            ))}
            {!results.rows.length && <p className="py-8 text-center">لا توجد أحاديث لعرضها هنا.</p>}
            {status}
            {results.total > PAGE_SIZE && (
              <div className="flex items-center justify-between">
                <button className={control} disabled={pending || !start} onClick={() => load(results.selection, results.page - 1)}>السابق</button>
                <span>{ar(results.page)} من {ar(Math.ceil(results.total / PAGE_SIZE))}</span>
                <button className={control} disabled={pending || start + PAGE_SIZE >= results.total} onClick={() => load(results.selection, results.page + 1)}>التالي</button>
              </div>
            )}
          </>
        )}
        <a className="block py-2 text-center text-sm font-semibold text-[var(--accent-ink)] underline" href="https://hadeethenc.com/ar/home" target="_blank" rel="noopener noreferrer">المصدر · HadeethEnc.com</a>
      </div>
    </div>
  )
}
