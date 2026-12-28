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
  size: number
  resize: (size: number) => void
  marked: boolean
  bookmark: () => void
  notify: (message: string, variant?: ToastVariant) => void
}

export function Tools({ book, page, item, size, resize, marked, bookmark, notify }: ToolsProps) {
  const [textOptions, setTextOptions] = useState(false)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const menu = useRef<HTMLDivElement>(null)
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

  async function share(mode: "image" | "text" | "copy", includeExplanation = false) {
    setOpen(false)
    setBusy(true)
    const content = includeExplanation && item
      ? { ...item, body: [...item.body, "", explanationTitle(item), ...item.explanation] }
      : page
    try {
      if (mode === "image") {
        if (item) {
          if (await copyMatnImage(book, item)) notify("تم نسخ صورة المتن.", "success")
          else notify("نسخ الصور غير متاح على هذا الجهاز.", "warning")
        } else if (await sharePageImage(book, page) === "downloaded") notify("تم تنزيل صورة الصفحة.")
      } else if (mode === "text" && navigator.share) {
        await navigator.share({ title: books[book].title, text: pageText(book, content) })
      } else {
        await navigator.clipboard.writeText(pageText(book, content))
        notify("نُسخ النص مع رابط المصدر.")
      }
    } catch (error) {
      if (mode === "image" && item)
        notify("تعذّر نسخ صورة المتن. تحقّق من إذن الحافظة وحاول مجددًا.", "warning")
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
        <button aria-label={item ? "مشاركة الحديث" : "مشاركة الصفحة"} disabled={busy} aria-expanded={open} onClick={() => { setTextOptions(false); setOpen(!open) }}>
          {busy ? <Loader2 className="animate-spin" /> : <Share2 />}
        </button>
        {open && <div className={s.shareMenu}>
          {textOptions ? <>
            <button onClick={() => share("text")}><FileText /> المتن فقط</button>
            <button onClick={() => share("text", true)}><FileText /> المتن والشرح</button>
          </> : <>
            <button onClick={() => share("image")}><Picture /> {item ? "نسخ صورة المتن" : "مشاركة كصورة"}</button>
            <button onClick={() => item?.explanation.length ? setTextOptions(true) : share("text")}><FileText /> مشاركة كنص</button>
          </>}
        </div>}
      </div>
    </div>
  </div>
}
