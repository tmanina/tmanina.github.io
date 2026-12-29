import { openShare } from "@/lib/share-card"
import { useBackStep } from "@/components/use-back-step"
import { useEffect, useRef, useState } from "react"
import { Loader2, Copy, FileText, Heart, Image as Picture, Minus, Plus, Share2 } from "lucide-react"
import type { ToastVariant } from "@/components/floating-toast"
import { ar, books, type Edition, type Page } from "./books"
import { copyMatnImage, pageText, sharePageImage } from "./page-share"
import { explanationTitle, type Hadith } from "./hadith"
import s from "./reading.module.css"

interface ToolsProps {
  book: Edition
  page: Page
  item?: Hadith
  related?: Hadith[]
  chooseHadith?: () => void
  size: number
  resize: (size: number) => void
  marked: boolean
  bookmark: () => void
  notify: (message: string, variant?: ToastVariant) => void
}

export function Tools({ book, page, item, related = [], chooseHadith, size, resize, marked, bookmark, notify }: ToolsProps) {
  const [textOptions, setTextOptions] = useState(false)
  const [open, setOpen] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const [busy, setBusy] = useState(false)
  const menu = useRef<HTMLDivElement>(null)
  useBackStep(open, () => {
    if (choosing) setChoosing(false)
    else if (textOptions) setTextOptions(false)
    else setOpen(false)
  }, 30)
  useEffect(() => {
    if (!open) return
    const outside = (event: Event) => {
      if (!menu.current?.contains(event.target as Node)) setOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      event.preventDefault()
      setOpen(false)
    }
    document.addEventListener("pointerdown", outside)
    document.addEventListener("keydown", escape)
    return () => {
      document.removeEventListener("pointerdown", outside)
      document.removeEventListener("keydown", escape)
    }
  }, [open])

  async function share(mode: "image" | "text" | "copy", includeExplanation = false, matn = item) {
    setOpen(false)
    setBusy(true)
    const content = includeExplanation && item
      ? { ...item, body: [...item.body, "", explanationTitle(item), ...item.explanation] }
      : page
    try {
      if (mode === "image") {
        if (matn) {
          if (await copyMatnImage(book, matn)) notify("تم نسخ صورة المتن.", "success")
          else notify("نسخ الصور غير متاح على هذا الجهاز.", "warning")
        } else if (await sharePageImage(book, page) === "downloaded") notify("تم تنزيل صورة الصفحة.")
      } else if (mode === "text") {
        const text = pageText(book, content)
        if (navigator.share) await navigator.share({ title: books[book].title, text })
        else openShare({ title: books[book].title, text: text.split("\n").slice(1).join("\n"), copyText: text })
      } else {
        await navigator.clipboard.writeText(pageText(book, content))
        notify("نُسخ النص مع رابط المصدر.")
      }
    } catch (error) {
      if (mode === "image" && matn)
        notify("تعذّر نسخ صورة المتن. حاول مجددًا أو انسخ النص.", "warning")
      else if (!(error instanceof DOMException && error.name === "AbortError"))
        notify("تعذّرت المشاركة. يمكنك تحديد النص ونسخه يدويًا.", "warning")
    } finally { setBusy(false) }
  }

  return <div className={s.tools}>
    <div>
      <button aria-label="تصغير الخط" disabled={size <= 18} onClick={() => resize(size - 1)}><Minus /></button>
      <output aria-label="حجم الخط الحالي">{ar(size)}</output>
      <button aria-label="تكبير الخط" disabled={size >= 36} onClick={() => resize(size + 1)}><Plus /></button>
    </div>
    <div>
      <button
        className={s.heartBtn}
        aria-label={marked ? "إزالة من المفضلة" : "حفظ في المفضلة"}
        title={marked ? "محفوظ في المفضلة (اضغط للإزالة)" : "حفظ في المفضلة"}
        aria-pressed={marked}
        onClick={bookmark}
      >
        <Heart fill={marked ? "currentColor" : "none"} />
        <span className={s.favLabel}>{marked ? "في المفضلة" : "مفضلة"}</span>
      </button>
      <button aria-label={item ? "نسخ المتن" : "نسخ الصفحة"} disabled={busy} onClick={() => share("copy")}><Copy /></button>
      <div ref={menu}>
        <button aria-label={item ? "مشاركة الحديث" : "مشاركة الصفحة"} disabled={busy} aria-expanded={open} onClick={() => { setChoosing(false); setTextOptions(false); setOpen(!open) }}>
          {busy ? <Loader2 className="animate-spin" /> : <Share2 />}
        </button>
        {open && <div className={s.shareMenu}>
          {choosing ? <>
            <strong>اختر متن الحديث لنسخه</strong>
            {related.map(h => <button key={h.key} onClick={() => share("image", false, h)}>
              {h.body[0]?.slice(0, 45)}…
            </button>)}
          </> : textOptions ? <>
            <button onClick={() => share("text")}><FileText /> المتن فقط</button>
            <button onClick={() => share("text", true)}><FileText /> المتن والشرح</button>
          </> : <>
            {(item || related.length > 0) ? (
              <button onClick={() => {
                if (item || related.length === 1) void share("image", false, item ?? related[0])
                else setChoosing(true)
              }}><Picture /> نسخ صورة المتن</button>
            ) : chooseHadith && (
              <button onClick={() => { setOpen(false); chooseHadith() }}><Picture /> اختر حديثًا لنسخ صورته</button>
            )}
            <button onClick={() => {
              setOpen(false)
              const content = item ?? page
              openShare({ title: books[book].title, text: pageText(book, content).split("\n").slice(1).join("\n"),
                copyText: pageText(book, content) })
            }}><Picture /> معاينة ومشاركة</button>
            {!item && <button onClick={() => share("image")}><Picture /> مشاركة كصورة</button>}
            <button onClick={() => item?.explanation.length ? setTextOptions(true) : share("text")}><FileText /> مشاركة كنص</button>
          </>}
        </div>}
      </div>
    </div>
  </div>
}
