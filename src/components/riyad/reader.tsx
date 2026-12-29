"use client"

import { optionalAsset } from "@/lib/android-test"
import { useBackStep } from "@/components/use-back-step"
import { useEffect, useMemo, useRef, useState } from "react"
import { ArrowRight, Bookmark, BookOpen, ChevronLeft, ChevronRight, Download, ExternalLink, Heart, List, Search, Settings2, Trash2, X } from "lucide-react"
import { FloatingToast, type ToastVariant } from "@/components/floating-toast"
import { ar, books, clean, downloadStore, indexOfChapters, marker, parsePages, source, type Edition, type Page } from "./books"
import { hadiths, explanationTitle, hadithLabel, resolveFavoriteKeys, type Hadith } from "./hadith"
import { Tools } from "./tools"
import { reference } from "./page-share"
import s from "./reading.module.css"

const views = { chapters: "الفهرس", search: "البحث", marks: "المفضلة والعلامات", options: "إعدادات القراءة" }
type View = keyof typeof views
type Prefs = { item?: number; favorites: number[]; favoriteKeys?: string[]; position: number; marks: number[]; size: number; color: "paper" | "night" | "white" }

function readPrefs(key: string, total: number): Prefs {
  const defaults: Prefs = { position: 11, item: 0, favorites: [], marks: [], size: 24, color: document.documentElement.classList.contains("dark") ? "night" : "paper" }
  try {
    const data = JSON.parse(localStorage.getItem(key) || "null")
    const valid = (n: number) => Number.isInteger(n) && n >= 1 && n <= total
    if (!data || !valid(data.position)) return defaults
    return {
      position: data.position,
      item: Number.isInteger(data.item) ? data.item : undefined,
      favorites: Array.isArray(data.favorites) ? data.favorites.filter((i: number) => valid(i + 1)) : [],
      favoriteKeys: Array.isArray(data.favoriteKeys) ? data.favoriteKeys.filter((k: unknown): k is string => typeof k === "string" && /^\d+:\d+$/.test(k)) : undefined,
      marks: Array.isArray(data.marks) ? data.marks.filter(valid) : [],
      size: Number.isInteger(data.size) && data.size >= 18 && data.size <= 36 ? data.size : 24,
      color: ["paper", "night", "white"].includes(data.color) ? data.color : defaults.color,
    }
  } catch { return defaults }
}

function previewText(page: Page) {
  return page.body.find(line => line.length > 30 && !line.startsWith("data:image/") && !line.startsWith("[")) || page.title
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

export default function Reader({ book, close, initialPanel }: { book: Edition; close: () => void; initialPanel?: View }) {
  const meta = books[book]
  const key = "tmanina.reader." + book + ".v1"
  const [prefs, setPrefs] = useState(() => readPrefs(key, meta.count))
  const [pages, setPages] = useState<Page[]>([])
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [panel, setPanel] = useState<View | undefined>(initialPanel)
  const [browsePages, setBrowsePages] = useState(false)
  const [query, setQuery] = useState("")
  const [limit, setLimit] = useState(40)
  const [folded, setFolded] = useState(false)
  const [browseHadith, setBrowseHadith] = useState(false)
  const [originalItem, setOriginalItem] = useState<number>()
  const [jump, setJump] = useState("")
  const [confirm, setConfirm] = useState(false)
  const [toast, setToast] = useState<{message: string; variant: ToastVariant}>()
  const dialog = useRef<HTMLDialogElement>(null)
  const area = useRef<HTMLDivElement>(null)
  const background = useRef<HTMLDivElement>(null)
  const file = useRef<Blob | undefined>(undefined)
  const current = prefs.position
  const items = useMemo(() => hadiths(pages, book), [pages, book])
  const nearest = useMemo(() => {
    const exact = items.findIndex(h => h.id === current)
    if (exact >= 0) return exact
    const containing = items.findIndex(h => h.id < current && h.end >= current)
    if (containing >= 0) return containing
    const later = items.findIndex(h => h.id > current)
    return later >= 0 ? later : items.length - 1
  }, [items, current])
  const index = prefs.item ?? nearest
  const item = items[index]?.id === current ? items[index] : undefined
  const page = item || pages[current - 1]
  const related = useMemo(() => {
    if (item) return [item]
    const matches = items.filter(h => h.id <= current && h.end >= current)
    const groups = new Set(matches.filter(h => h.group.length > 1).map(h => h.explanation))
    return groups.size ? items.filter(h => matches.includes(h) || groups.has(h.explanation)) : matches
  }, [item, items, current])
  const step = item ? index + 1 : current
  const total = item ? items.length : meta.count
  const resolvedFavKeys = useMemo(
    () => resolveFavoriteKeys(items, prefs.favoriteKeys, prefs.favorites),
    [items, prefs.favoriteKeys, prefs.favorites]
  )
  const totalSaved = (items.length ? resolvedFavKeys.length : (prefs.favoriteKeys?.length ?? prefs.favorites.length)) + prefs.marks.length
  const marked = item ? resolvedFavKeys.includes(item.key) : prefs.marks.includes(current)
  const hasPrintedTitle = page?.body.slice(0, 2).some(line => clean(line) === clean(page.title))
  const divider = !item && book === 9260 && page ? page.body.findIndex(marker) : -1
  const explanation = item?.explanation ?? (divider >= 0 ? page.body.slice(divider + 1) : [])
  const notify = (message: string, variant: ToastVariant = "success") => setToast({ message, variant })

  // One-time silent migration from legacy index-based favorites to stable `<pageId>:<occ>` keys
  useEffect(() => {
    if (!items.length || prefs.favoriteKeys !== undefined || !prefs.favorites.length) return
    const migrated = resolveFavoriteKeys(items, undefined, prefs.favorites)
    const next = { ...prefs, favoriteKeys: migrated }
    setPrefs(next)
    try { localStorage.setItem(key, JSON.stringify(next)) } catch { /* ignore */ }
  }, [items, key, prefs])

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
        const response = await fetch(optionalAsset(`/books/riyad-${book}.json`), { signal: controller.signal })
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

  function go(n: number, selected?: number) {
    if (!Number.isInteger(n) || n < 1 || n > pages.length) {
      notify("أدخل رقمًا بين ١ و" + ar(pages.length), "warning")
      return
    }
    update({ position: n, item: selected ?? -1 })
    setFolded(false)
    setPanel(undefined)
    setJump("")
    area.current?.scrollTo(0, 0)
  }

  function openItem(i: number) {
    if (items[i]) go(items[i].id, i)
  }

  function jumpTo() {
    const number = Number(jump.replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 1632)))
    if (!browseHadith) return go(number)
    const matches = items.filter(h => h.number === ar(number))
    if (!matches.length) return notify("الرقم غير موجود في ترقيم هذه الطبعة.", "warning")
    if (matches.length > 1) {
      setQuery(ar(number))
      setLimit(40)
      return
    }
    openItem(items.indexOf(matches[0]))
  }

  function turn(delta: number) {
    if (step + delta < 1 || step + delta > total) return
    if (item) openItem(index + delta)
    else go(current + delta)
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
  const searching = panel === "search" || (panel === "chapters" && !!query.trim())
  const term = clean(query)
  const listItems = (panel === "search" && !!item) || (panel === "chapters" && browseHadith)
  const candidates: (Page | Hadith)[] = listItems ? items : pages
  const searchIndex = useMemo(() => searching ? candidates.map(p =>
    clean([p.title, ...p.body, ...p.notes, ...("explanation" in p ? p.explanation : [])]
      .filter(t => !t.startsWith("data:image/")).join(" "))) : [], [candidates, searching])
  const results = useMemo<(Page | Hadith)[]>(() => {
    if (panel === "marks") {
      const favKeySet = new Set(resolvedFavKeys)
      return [...items.filter(h => favKeySet.has(h.key)), ...pages.filter(p => prefs.marks.includes(p.id))]
    }
    if (listItems && /^\d+$/.test(term)) return items.filter(h => h.number === ar(Number(term)))
    if (term && searching) return candidates.filter((_, i) => searchIndex[i].includes(term))
    return panel === "search" || browsePages || listItems ? candidates : chapters
  }, [panel, term, searching, searchIndex, pages, items, prefs.marks, resolvedFavKeys, chapters, browsePages, listItems, candidates])

  function show(view?: View) {
    setJump("")
    setPanel(view)
    setBrowseHadith(!!item)
    setBrowsePages(false)
    setQuery("")
    setConfirm(false)
    setLimit(40)
  }

  function back() {
    if (confirm) setConfirm(false)
    else if (panel) show()
    else close()
  }
  useBackStep(true, back, 20)

  function bookmark(id = current, selected = -1) {
    if (selected >= 0 && items[selected]) {
      const targetKey = items[selected].key
      const exists = resolvedFavKeys.includes(targetKey)
      const nextKeys = exists ? resolvedFavKeys.filter(k => k !== targetKey) : [...resolvedFavKeys, targetKey]
      const keySet = new Set(nextKeys)
      // Keep legacy numeric indices mirrored for safe rollback compatibility
      const nextLegacy = items.reduce<number[]>((acc, h, idx) => (keySet.has(h.key) ? [...acc, idx] : acc), [])
      update({ favoriteKeys: nextKeys, favorites: nextLegacy })
      notify(exists ? "تمت إزالة الحديث من المفضلة." : "تم حفظ الحديث في المفضلة — افتح زر «المفضلة» بالأسفل لعرضه.")
      return
    }
    const exists = prefs.marks.includes(id)
    update({ marks: exists ? prefs.marks.filter(n => n !== id) : [...prefs.marks, id] })
    notify(exists ? "تمت إزالة الموضع من المفضلة." : "تم حفظ الموضع في المفضلة — افتح زر «المفضلة» بالأسفل لعرضه.")
  }

  return (
    <dialog ref={dialog} dir="rtl" aria-label={meta.title} className={s.reader} data-tone={prefs.color}
      onCancel={e => { e.preventDefault(); back() }}
      onKeyDown={e => {
        if (panel || !page || e.target instanceof HTMLInputElement) return
        if (e.key === "ArrowLeft") turn(1)
        if (e.key === "ArrowRight") turn(-1)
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
        <div className={s.scroll} ref={area} key={current + ":" + index}>
          {!page ? <div className="p-8 text-center" role="status">
            {failed ? <>تعذّر فتح الكتاب. <button onClick={() => setAttempt(v => v + 1)}>إعادة المحاولة</button></> : "جارٍ تجهيز الكتاب…"}
          </div> : <article className={s.page}>
            <Tools item={item} related={related} chooseHadith={() => { show("chapters"); setBrowseHadith(true) }} book={book} page={page} size={prefs.size} resize={size => update({ size })}
              marked={marked} bookmark={() => bookmark(current, item ? index : -1)} notify={notify} />
            <div className={s.kicker}>
              <span>{item ? hadithLabel(item) : meta.subtitle}</span>
              <button className={s.switchMode} onClick={() => {
                  if (item) { setOriginalItem(index); go(current) }
                  else openItem(originalItem !== undefined && items[originalItem]?.id === current ? originalItem : nearest)
                }}>
                {item ? "الصفحة الأصلية" : "قراءة بالأحاديث"}
              </button>
              <a target="_blank" rel="noopener noreferrer" href={source(book, current)}>{reference(page)} <ExternalLink /></a>
            </div>
            {current === 1 && <button className={s.toggle} onClick={() => openItem(0)}>
              الانتقال إلى أول حديث <ChevronLeft />
            </button>}
            <div className={s.body} style={{ fontSize: prefs.size }}>
              <section className={s.paperCard} data-matn={book === 2348 || divider > 0 || !!item}>
                {(current === 1 || !hasPrintedTitle) && <h3>{current === 1 ? meta.title : page.title || meta.title}</h3>}
                {page.body.join("").trim() ? <Paragraphs lines={divider < 0 ? page.body : page.body.slice(0, divider)} /> :
                  <p className="text-center text-base">لا يوجد نص في هذا الموضع من المصدر.</p>}
                {page.notes.length > 0 && <aside className={s.notes}><Paragraphs lines={page.notes} /></aside>}
              </section>
              {(explanation.length > 0 || divider >= 0) && <section className={s.paperCard}>
                <button className={s.disclosure} aria-expanded={!folded} onClick={() => setFolded(!folded)}>
                  <BookOpen aria-hidden /> <b aria-hidden>{item ? "الشرح" : page.body[divider]}</b> <span>{folded ? "إظهار الشرح" : "إخفاء الشرح"}</span>
                </button>
                {!folded && <div className={s.commentary}>
                  {item && item.group.length > 1 && <div className={s.shared}>{explanationTitle(item)}</div>}
                  <Paragraphs lines={explanation} />
                </div>}
              </section>}
            </div>
            <div className={s.links}>
              <a target="_blank" rel="noopener noreferrer" href={source(book, current)}>المكتبة الشاملة <ExternalLink /></a>
              <span>الموضع {ar(current)}{item && item.end > current ? " – " + ar(item.end) : ""}</span>
            </div>
          </article>}
        </div>
        <div className={s.footer}>
          <div className={s.progress}><div style={{ width: (100 * step / total) + "%" }} /></div>
          <div className={s.bar}>
            <button aria-label={item ? "الحديث السابق" : "السابق"} disabled={!page || step === 1} onClick={() => turn(-1)}><ChevronRight /><span className={s.turn}>{item ? "الحديث السابق" : "السابق"}</span></button>
            <button disabled={!page} className="flex-1" onClick={() => show("chapters")}><List />الفهرس <span>{item ? (item.number ? hadithLabel(item) : "غير مرقّم") : ar(step) + " من " + ar(total)}</span></button>
            <button
              disabled={!page}
              className={s.favBtn}
              data-has={totalSaved > 0}
              aria-label={totalSaved > 0 ? `المفضلة والعلامات (${ar(totalSaved)})` : "المفضلة والعلامات"}
              onClick={() => show("marks")}
            >
              <Heart fill={totalSaved > 0 ? "currentColor" : "none"} />
              <span className={s.favLabel}>المفضلة</span>
              {totalSaved > 0 && <span className={s.favBadge}><span>{ar(totalSaved)}</span></span>}
            </button>
            <button aria-label={item ? "الحديث التالي" : "التالي"} disabled={!page || step === total} onClick={() => turn(1)}><span className={s.turn}>{item ? "الحديث التالي" : "التالي"}</span><ChevronLeft /></button>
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
            {panel !== "marks" && <input type="search" autoFocus={panel === "search"} className={s.input} placeholder="ابحث في الأبواب ونصوص الكتاب…" aria-label="عبارة البحث"
              value={query} onChange={e => { setQuery(e.target.value); setLimit(40) }} />}
            {panel === "chapters" && <form className={s.jump} onSubmit={e => { e.preventDefault(); jumpTo() }}>
              <input className={s.input} aria-label={browseHadith ? "رقم الحديث" : "رقم الموضع"} inputMode="numeric" value={jump} onChange={e => setJump(e.target.value)}
                placeholder={browseHadith ? "رقم الحديث في هذه الطبعة" : `موضع الشاملة من ١ إلى ${ar(meta.count)}`} />
              <button>انتقال</button>
            </form>}
            {panel === "chapters" && !term && <div className={s.tabs}>
              <button aria-pressed={!browsePages && !browseHadith} onClick={() => { setJump(""); setBrowseHadith(false); setBrowsePages(false); setLimit(40) }}>الأبواب</button>
              <button aria-pressed={browseHadith} onClick={() => { setJump(""); setBrowseHadith(true); setBrowsePages(false); setLimit(40) }}>الأحاديث</button>
              <button aria-pressed={browsePages} onClick={() => { setJump(""); setBrowseHadith(false); setBrowsePages(true); setLimit(40) }}>كل المواضع</button>
            </div>}
            <div className={s.results} key={String(browsePages) + String(browseHadith) + term}>
              {panel !== "marks" && !term && page && <button className={s.resume} onClick={() => setPanel(undefined)}>
                <Bookmark fill="currentColor" />
                <span>استكمال القراءة · {reference(page)}<small>{previewText(page)}</small></span>
                <b>استكمال</b>
              </button>}
              {panel === "chapters" && !term && !browsePages && !browseHadith &&
                <button className={s.first} onClick={() => openItem(0)}>بداية الأحاديث · إنما الأعمال بالنيات <ChevronLeft /></button>}
              <p>{panel === "marks" && !results.length ? "لم تحفظ أحاديث في المفضلة بعد — اضغط على أيقونة القلب ❤️ بجانب أي حديث أو موضع ليظهر هنا." :
                !results.length ? "لم نجد نتائج. جرّب عبارة أقصر." : `عدد النتائج · ${ar(results.length)}`}</p>
              {results.slice(0, limit).map(p => {
                const h = "explanation" in p ? p : undefined
                const selected = h ? items.indexOf(h) : -1
                const active = h ? item === h : !item && p.id === current
                const label = h ? hadithLabel(h) : "الموضع " + ar(p.id)
                const line = term && [...p.body, ...p.notes, ...(h?.explanation || [])].find(t => !t.startsWith("data:image/") && clean(t).includes(term))
                const snippet = line ? excerpt(line, term) : previewText(p)
                const favorite = h ? resolvedFavKeys.includes(h.key) : prefs.marks.includes(p.id)
                return <div key={p.id + ":" + selected} className={s.result} data-current={active}>
                  <button className={s.open} aria-label={`${p.title} · ${label}`} onClick={() => h ? openItem(selected) : go(p.id)}>
                    <span>{h ? h.number || "•" : ar(p.id)}</span>
                    <span>
                      <strong>{p.title || meta.title}</strong>
                      {snippet !== p.title && <small>{snippet}</small>}
                      <span className={s.tags}>
                        {active && <b>آخر موضع</b>}
                        <b>{reference(p)}</b>
                        {book === 9260 && (h ? h.explanation.length > 0 : p.body.some(marker)) && <b><BookOpen />الشرح</b>}
                      </span>
                    </span>
                  </button>
                  <button className={s.heartBtn} aria-label={`مفضلة · ${label}`} aria-pressed={favorite} onClick={() => bookmark(p.id, selected)}>
                    <Heart fill={favorite ? "currentColor" : "none"} />
                  </button>
                </div>
              })}
              {results.length > limit && <button className={s.toggle} onClick={() => setLimit(limit + 60)}>عرض المزيد</button>}
            </div>
          </>}
        </section>
      </div>}
      <FloatingToast isVisible={!!toast} variant={toast?.variant} message={toast?.message || ""} onClose={() => setToast(undefined)} />
    </dialog>
  )
}
