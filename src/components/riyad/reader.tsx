"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { ArrowRight, Bookmark, ChevronLeft, ChevronRight, Copy, Download, ExternalLink, List, Search, Settings2, Trash2, X } from "lucide-react"
import { FloatingToast, type ToastVariant } from "@/components/floating-toast"
import { ar, books, clean, downloadStore, indexOfChapters, marker, parsePages, source, type Edition, type Page } from "./books"
import s from "./reading.module.css"

const views = { chapters: "الفهرس", search: "البحث", marks: "العلامات", options: "إعدادات القراءة" }
type View = keyof typeof views
type Prefs = { position: number; marks: number[]; size: number; color: "paper" | "night" | "white" }

function readPrefs(key: string, total: number): Prefs {
  const defaults: Prefs = { position: 1, marks: [], size: 24, color: document.documentElement.classList.contains("dark") ? "night" : "paper" }
  try {
    const data = JSON.parse(localStorage.getItem(key) || "null")
    const valid = (n: number) => Number.isInteger(n) && n >= 1 && n <= total
    if (!data || !valid(data.position)) return defaults
    return {
      position: data.position,
      marks: Array.isArray(data.marks) ? data.marks.filter(valid) : [],
      size: Number.isInteger(data.size) && data.size >= 18 && data.size <= 36 ? data.size : 24,
      color: ["paper", "night", "white"].includes(data.color) ? data.color : defaults.color,
    }
  } catch { return defaults }
}

function reference(page: Page) {
  return [page.part && "ج " + ar(Number(page.part)), page.printed ? "ص " + ar(page.printed) : "موضع " + ar(page.id)].filter(Boolean).join(" · ")
}

// Locate the result in normalized text, then show the original, vocalized passage.
function excerpt(line: string, term: string) {
  const hit = clean(line).indexOf(term)
  if (hit < 48) return line
  let low = 0, high = line.length
  while (low < high) {
    const middle = Math.floor((low + high) / 2)
    if (clean(line.slice(0, middle)).length < hit - 20) low = middle + 1
    else high = middle
  }
  return "…" + line.slice(line.lastIndexOf(" ", low) + 1)
}

function Paragraphs({ lines }: { lines: string[] }) {
  return <>{lines.map((text, i) => /^data:image\/(png|gif);base64,/.test(text) ?
    <img key={i} src={text} alt="رسم توضيحي من أصل الكتاب" /> : (
    <p key={i} className={/^\s*\[.+\]\s*$/.test(text) ? s.heading : undefined}>{text}</p>
  ))}</>
}

export default function Reader({ book, close }: { book: Edition; close: () => void }) {
  const meta = books[book]
  const key = "tmanina.reader." + book + ".v1"
  const [prefs, setPrefs] = useState(() => readPrefs(key, meta.count))
  const [pages, setPages] = useState<Page[]>([])
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [panel, setPanel] = useState<View>()
  const [query, setQuery] = useState("")
  const [limit, setLimit] = useState(40)
  const [folded, setFolded] = useState(false)
  const [preview, setPreview] = useState(false)
  const [jump, setJump] = useState("")
  const [confirm, setConfirm] = useState(false)
  const [toast, setToast] = useState<{message: string; variant: ToastVariant}>()
  const dialog = useRef<HTMLDialogElement>(null)
  const area = useRef<HTMLDivElement>(null)
  const background = useRef<HTMLDivElement>(null)
  const file = useRef<Blob | undefined>(undefined)
  const current = prefs.position
  const page = pages[current - 1]
  const next = pages[current]
  const marked = prefs.marks.includes(current)
  const hasPrintedTitle = page?.body.slice(0, 2).some(line => clean(line) === clean(page.title))
  const divider = book === 9260 && page ? page.body.findIndex(marker) : -1
  const canPreview = book === 9260 && next && marker(next.body[0] || "")
  const notify = (message: string, variant: ToastVariant = "success") => setToast({ message, variant })

  useEffect(() => {
    const modal = dialog.current!
    const overflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    modal.showModal()
    return () => {
      modal.close()
      document.body.style.overflow = overflow
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      setFailed(false)
      let data = await downloadStore(book, "get").catch(() => undefined)
      const local = Boolean(data)
      if (!data) {
        const response = await fetch(`/books/riyad-${book}.json`, { signal: controller.signal })
        if (!response.ok) throw new Error()
        data = await response.blob()
      }
      const parsed = parsePages(await data.text(), book)
      if (controller.signal.aborted) return
      file.current = data
      setSaved(local)
      setPages(parsed)
    }
    load().catch(() => { if (!controller.signal.aborted) setFailed(true) })
    return () => controller.abort()
  }, [book, attempt])

  useEffect(() => {
    background.current?.toggleAttribute("inert", Boolean(panel))
  }, [panel])

  function update(change: Partial<Prefs>) {
    const value = { ...prefs, ...change }
    setPrefs(value)
    try { localStorage.setItem(key, JSON.stringify(value)) }
    catch { notify("تعذّر حفظ إعدادات القراءة على الجهاز.", "warning") }
  }

  function go(n: number) {
    if (!Number.isInteger(n) || n < 1 || n > pages.length) {
      notify("أدخل رقمًا بين ١ و" + ar(pages.length), "warning")
      return
    }
    update({ position: n })
    setFolded(false)
    setPreview(false)
    setPanel(undefined)
    setJump("")
    area.current?.scrollTo(0, 0)
  }

  async function save() {
    if (busy || !file.current) return
    setBusy(true)
    try {
      await downloadStore(book, saved ? "remove" : "save", file.current)
      notify(saved ? "حُذفت النسخة المحفوظة وبقيت علاماتك." : "حُفظ الكتاب للقراءة بدون إنترنت.")
      setSaved(!saved)
      setConfirm(false)
    } catch { notify("تعذّر تغيير التنزيلات. تحقّق من مساحة الجهاز.", "error") }
    finally { setBusy(false) }
  }

  const chapters = useMemo(() => indexOfChapters(pages), [pages])
  const searching = panel === "search"
  const searchIndex = useMemo(() => searching ? pages.map(p =>
    clean([p.title, ...p.body, ...p.notes].filter(t => !t.startsWith("data:image/")).join(" "))) : [], [pages, searching])
  const term = clean(query)
  const results = useMemo(() => {
    if (panel === "marks") return pages.filter(p => prefs.marks.includes(p.id))
    if (panel === "search") return term ? pages.filter((_, i) => searchIndex[i].includes(term)) : []
    return chapters
  }, [panel, term, searchIndex, pages, prefs.marks, chapters])

  function show(view?: View) {
    setPanel(view)
    setConfirm(false)
    setLimit(40)
  }

  function bookmark() {
    update({ marks: marked ? prefs.marks.filter(n => n !== current) : [...prefs.marks, current] })
  }

  return (
    <dialog ref={dialog} dir="rtl" aria-label={meta.title} className={s.reader} data-tone={prefs.color}
      onCancel={e => { e.preventDefault(); if (panel) show(); else close() }}
      onKeyDown={e => {
        if (panel || !page || e.target instanceof HTMLInputElement) return
        if (e.key === "ArrowLeft" && next) go(current + 1)
        if (e.key === "ArrowRight" && current > 1) go(current - 1)
      }}>
      <div className={s.layout} ref={background}>
        <div className={s.bar}>
          <button aria-label="رجوع للمكتبة" onClick={close}><ArrowRight /></button>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-base font-bold">{meta.title}</h2>
            <div className="truncate text-xs leading-5">{meta.author}</div>
          </div>
          <button disabled={!page} aria-label="البحث في الكتاب" onClick={() => show("search")}><Search /></button>
          <button aria-label="إعدادات القراءة" onClick={() => show("options")}><Settings2 /></button>
        </div>
        <div className={s.scroll} ref={area} key={current}>
          {!page ? <div className="p-8 text-center" role="status">
            {failed ? <>تعذّر فتح الكتاب. <button onClick={() => setAttempt(v => v + 1)}>إعادة المحاولة</button></> : "جارٍ تجهيز الكتاب…"}
          </div> : <article className={s.page}>
            <div className={s.kicker}><span>{reference(page)}</span>
              <button aria-label="حفظ علامة" aria-pressed={marked} onClick={bookmark}><Bookmark fill={marked ? "currentColor" : "none"} /></button>
            </div>
            {(current === 1 || !hasPrintedTitle) && <h3>{current === 1 ? meta.title : page.title || meta.title}</h3>}
            {current === 1 && <button className={s.toggle} onClick={() => go(11)}>
              الانتقال إلى أول حديث <ChevronLeft />
            </button>}
            <div className={s.ornament} aria-hidden>✧</div>
            <div className={s.body} style={{ fontSize: prefs.size }}>
              {page.body.join("").trim() ? <Paragraphs lines={divider < 0 ? page.body : page.body.slice(0, divider)} /> :
                <p className="text-center text-base">لا يوجد نص في هذا الموضع من المصدر.</p>}
              {divider >= 0 && <>
                <button className={s.toggle} aria-expanded={!folded} onClick={() => setFolded(!folded)}>
                  {folded ? "إظهار الشرح" : "إخفاء الشرح"}
                </button>
                {!folded && <div className={s.commentary}><Paragraphs lines={page.body.slice(divider)} /></div>}
              </>}
              {page.notes.length > 0 && <aside className={s.notes}><Paragraphs lines={page.notes} /></aside>}
              {canPreview && <>
                <button className={s.toggle} aria-expanded={preview} onClick={() => setPreview(!preview)}>
                  {preview ? "إخفاء الشرح" : "عرض بداية الشرح"} · {reference(next)}
                </button>
                {preview && <div className={s.commentary}>
                  <Paragraphs lines={next.body} />
                  <button className={s.toggle} onClick={() => go(next.id)}>فتح صفحة الشرح</button>
                </div>}
              </>}
            </div>
            <div className={s.links}>
              <a target="_blank" rel="noopener noreferrer" href={source(book, current)}>المكتبة الشاملة <ExternalLink /></a>
              <button onClick={async () => {
                try {
                  await navigator.clipboard.writeText([meta.title, reference(page), ...page.body.filter(line => !line.startsWith("data:image/")), ...page.notes, source(book, current)].join("\n"))
                  notify("نُسخت الصفحة مع رابط المصدر.")
                } catch { notify("تعذّر النسخ. يمكنك تحديد النص يدويًا.", "warning") }
              }}><Copy /> نسخ الصفحة</button>
            </div>
          </article>}
        </div>
        <div className={s.footer}>
          <div className={s.progress}><div style={{ width: (100 * current / meta.count) + "%" }} /></div>
          <div className={s.bar}>
            <button aria-label="السابق" disabled={!page || current === 1} onClick={() => go(current - 1)}><ChevronRight /></button>
            <button disabled={!page} className="flex-1" onClick={() => show("chapters")}><List />الفهرس <span>{ar(current)} من {ar(meta.count)}</span></button>
            <button disabled={!page} aria-label="العلامات" onClick={() => show("marks")}><Bookmark /></button>
            <button aria-label="التالي" disabled={!next} onClick={() => go(current + 1)}><ChevronLeft /></button>
          </div>
        </div>
      </div>

      {panel && <div className={s.overlay} onClick={e => { if (e.target === e.currentTarget) show() }}>
        <section className={s.panel} role="dialog" aria-label={views[panel]} aria-modal="true">
          <div className={s.bar}>
            <h3 className="flex-1 font-bold">{views[panel]}</h3>
            <button aria-label="إغلاق اللوحة" onClick={() => show()} autoFocus={panel !== "search"}><X /></button>
          </div>
          {panel === "options" ? <div className={s.options}>
            <label>حجم الخط · {ar(prefs.size)}
              <input type="range" className="mt-3 block w-full" min={18} max={36} value={prefs.size}
                onChange={e => update({ size: +e.target.value })} />
            </label>
            <div className={s.tones}>
              {(["white", "paper", "night"] as const).map(color => <button key={color} aria-pressed={prefs.color === color}
                onClick={() => update({ color })}>{{white:"أبيض", paper:"ورقي", night:"ليلي"}[color]}</button>)}
            </div>
            <p className="text-sm leading-7">{book === 9260 ? "المتن والشرح بترتيب كتاب ابن عثيمين، دار الوطن، ١٤٢٦ هـ. قد يشمل الشرح عدة أحاديث." :
              "رياض الصالحين للإمام النووي بتحقيق ماهر الفحل، دار ابن كثير، ١٤٢٨ هـ. يختلف الترقيم عن طبعة الشرح."}</p>
            {confirm && <p>تحذف التنزيل من جهازك؟ ستبقى علاماتك وموضع القراءة.</p>}
            <button className={s.toggle} disabled={!page || busy} onClick={() => saved && !confirm ? setConfirm(true) : save()}>
              {saved ? <Trash2 /> : <Download />}
              {confirm ? "تأكيد الحذف" : saved ? "حذف التنزيل" : "حفظ بدون إنترنت"}
              {file.current && " · " + (file.current.size / 1000000).toFixed(1) + " MB"}
            </button>
            {confirm && <button onClick={() => setConfirm(false)}>إلغاء</button>}
          </div> : <>
            {panel === "search" && <input type="search" autoFocus className={s.input} placeholder="ابحث في النص والعناوين" aria-label="عبارة البحث"
              value={query} onChange={e => { setQuery(e.target.value); setLimit(40) }} />}
            {panel === "chapters" && <form className={s.jump} onSubmit={e => { e.preventDefault(); go(Number(jump.replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 1632)))) }}>
              <input className={s.input} aria-label="رقم الموضع" inputMode="numeric" value={jump} onChange={e => setJump(e.target.value)}
                placeholder={`موضع الشاملة من ١ إلى ${ar(meta.count)}`} />
              <button>انتقال</button>
            </form>}
            <div className={s.results}>
              {panel === "chapters" && <button onClick={() => go(11)}>بداية الأحاديث · إنما الأعمال بالنيات</button>}
              <p className="text-sm">{panel === "search" && !term ? "اكتب كلمة أو عبارة للبحث في الكتاب" :
                panel === "marks" && !results.length ? "احفظ علامة من أعلى الصفحة للرجوع إليها هنا." : `عدد النتائج · ${ar(results.length)}`}</p>
              {results.slice(0, limit).map(p => {
                const line = panel === "search" && [...p.body, ...p.notes].find(t => !t.startsWith("data:image/") && clean(t).includes(term))
                const snippet = line && excerpt(line, term)
                return <button key={p.id} onClick={() => go(p.id)}>
                  <span className="block text-xs">{reference(p)} · الموضع {ar(p.id)}</span>
                  <strong>{p.title || meta.title}</strong>
                  {snippet && <span className="line-clamp-2 text-sm">{snippet}</span>}
                </button>
              })}
              {results.length > limit && <button onClick={() => setLimit(limit + 60)}>عرض المزيد</button>}
            </div>
          </>}
        </section>
      </div>}
      <FloatingToast isVisible={!!toast} variant={toast?.variant} message={toast?.message || ""} onClose={() => setToast(undefined)} />
    </dialog>
  )
}
