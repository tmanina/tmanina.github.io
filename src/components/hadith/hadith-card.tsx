import { openShare } from "@/lib/share-card"
import { Share2, ArrowRight, Bookmark, BookOpen, Check, ChevronLeft, ChevronRight, Copy, Globe, Heart } from "lucide-react"
import {
  gradeAr, gradeBadgeCls, isApiHadithTextEntry,
  type HadithItem, type ReviewedSharhEntry, type SharhEntry,
} from "@/components/hadith/hadith-utils"

type CardProps = {
  item: HadithItem
  entry: SharhEntry | ReviewedSharhEntry | null
  favorite: boolean
  copied: boolean
  onFavorite: () => void
  onCopy: () => void
}

const amiri = { fontFamily: "var(--font-amiri), Amiri, serif" }
const tool = "grid size-11 place-items-center rounded-full hover:bg-[var(--tint)]"

function Explanation({ entry }: { entry: NonNullable<CardProps["entry"]> }) {
  const textOnly = "match" in entry && isApiHadithTextEntry(entry)
  return (
    <details open className={paper}>
      <summary className="flex cursor-pointer items-center gap-2 p-4 text-lg font-extrabold text-[var(--accent-ink)]">
        <BookOpen size={20} aria-hidden="true" />
        {textOnly ? "نص الحديث" : "شرح الحديث"}
        {!textOnly && entry.verified && <span className="rounded-full bg-[var(--tint)] px-2 text-sm">موثق</span>}
      </summary>
      <div className="space-y-4 px-4 pb-5 text-[18px] leading-[2.05] sm:px-6 sm:text-lg sm:leading-9" style={{ fontFamily: "var(--font-cairo), sans-serif" }}>
        {textOnly ? (
          <>
            <p style={amiri} className="text-2xl leading-loose">{entry.text}</p>
            <p className="text-base">شرح ابن عثيمين غير متاح حالياً - سيتم إضافته إن شاء الله</p>
          </>
        ) : (
          <>
            {"summary" in entry && entry.summary && <div><strong className="block">مختصر الشرح</strong>{entry.summary}</div>}
            <p className="whitespace-pre-line">{"deepExplanation" in entry && entry.deepExplanation ? entry.deepExplanation : entry.text}</p>
            {"benefits" in entry && !!entry.benefits?.length && (
              <div>
                <strong>فوائد الحديث</strong>
                <ul className="list-disc space-y-2 ps-5">{entry.benefits.map((benefit, i) => <li key={i}>{benefit}</li>)}</ul>
              </div>
            )}
            {"notes" in entry && entry.notes && <p className="rounded-xl bg-[var(--tint)] p-3">{entry.notes}</p>}
            <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-[hsl(var(--border))] pt-3 text-[15px] leading-7 text-[hsl(var(--muted-foreground))]">
              <span>{entry.bookTitle || entry.bookName || entry.source}</span>
              <span>{entry.scholar}</span>
              {entry.attribution && <span>{entry.attribution}</span>}
              {entry.sourceUrl && <a href={entry.sourceUrl} target="_blank" rel="noopener noreferrer" className="font-bold underline">المصدر</a>}
            </div>
          </>
        )}
      </div>
    </details>
  )
}

const paper = "rounded-2xl border border-[var(--edge)] bg-[hsl(var(--card))] shadow-sm"
const chip = "inline-flex items-center gap-1 rounded-full bg-[var(--sand)] px-2.5 py-1 text-sm font-bold text-[var(--accent-ink)]"
const nav = "inline-flex min-h-11 items-center justify-center gap-1 rounded-xl border border-[var(--edge)] bg-[var(--sand)] px-1 text-sm font-bold text-[var(--accent-ink)] disabled:opacity-50 sm:text-base"

function Tools({ item, book, favorite, copied, onFavorite, onCopy }: Pick<CardProps, "favorite" | "copied" | "onFavorite" | "onCopy" | "item"> & { book: string }) {
  return (
    <>
      <button type="button" aria-label="مشاركة الحديث" className={tool} onClick={() => openShare({
        title: book, text: item.ar?.text || item.en?.text || "", source: "حديث " + item.hadithNumber,
      })}><Share2 size={18} /></button>
      <button type="button" onClick={onFavorite} aria-pressed={favorite} aria-label="المفضلة" className={`${tool} aria-pressed:text-rose-600 dark:aria-pressed:text-rose-400`}>
        <Heart size={20} fill={favorite ? "currentColor" : "none"} />
      </button>
      <button type="button" onClick={onCopy} aria-label={copied ? "تم النسخ" : "نسخ الحديث"} className={tool}>
        {copied ? <Check size={20} /> : <Copy size={18} />}
      </button>
    </>
  )
}

function Grades({ item }: { item: HadithItem }) {
  const grades = item.ar?.grades?.length ? item.ar.grades : (item.en?.grades || [])
  return grades.map((g, i) => (
    <span key={i} className={`rounded-full px-2.5 py-1 text-sm font-semibold ${gradeBadgeCls(g.grade)}`}>{gradeAr(g.grade)}</span>
  ))
}

export function HadithCard({ book, item, entry, last, onRead, ...actions }: CardProps & { book: string; last: boolean; onRead: () => void }) {
  const hasExplanation = entry && !("match" in entry && isApiHadithTextEntry(entry))
  return (
    <article className={`${paper} relative flex items-start gap-2 py-3 pe-1 ps-3 transition hover:shadow-md sm:gap-4 sm:p-5 ${last ? "ring-2 ring-[#d4a646]/75" : ""}`}>
      <span className={`${chip} mt-1 min-w-8 justify-center rounded-xl`}>{item.hadithNumber}</span>
      <div className="min-w-0 flex-1">
        <button type="button" onClick={onRead} className="block w-full text-start after:absolute after:inset-0 after:rounded-2xl"
          aria-label={`قراءة الحديث ${item.hadithNumber}`}>
          <span dir="auto" className="line-clamp-3 text-[17px] font-extrabold leading-[1.85] sm:text-xl sm:leading-10">
            {item.ar?.text || item.en?.text || "(النص العربي غير متاح)"}
          </span>
        </button>
        {(hasExplanation || last || item.ar?.grades?.length || item.en?.grades?.length) ? (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {last && <span className={`${chip} bg-[#fff0be] text-[#804711] dark:bg-[#493717] dark:text-[#ffe6a8]`}><Bookmark size={14} fill="currentColor" />آخر موضع</span>}
            {hasExplanation && <span className={chip}><BookOpen size={15} />مع الشرح</span>}
            <Grades item={item} />
          </div>
        ) : null}
      </div>
      <div className="relative flex flex-col text-[var(--accent-ink)]"><Tools item={item} book={book} {...actions} /></div>
    </article>
  )
}

interface ReaderProps extends CardProps {
  book: string
  position: number
  total: number
  translated: boolean
  translationAvailable?: boolean
  translationText?: string
  translationError?: boolean
  onTranslate: () => void
  onBack: () => void
  onNext?: () => void
  onPrevious?: () => void
}

export function HadithReader({ item, entry, book, position, total, translated, translationAvailable, translationText, translationError, onTranslate, onBack, onNext, onPrevious, ...actions }: ReaderProps) {
  return (
    <div className="space-y-4 [overflow-wrap:anywhere]">
      <div className="flex items-center justify-between gap-2 text-[var(--accent-ink)]">
        <button type="button" className="flex min-h-11 items-center gap-2 font-bold" onClick={onBack}><ArrowRight size={20} />قائمة الأحاديث</button>
        <div className="flex"><Tools item={item} book={book} {...actions} /></div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-extrabold">{book} · حديث {item.hadithNumber}</h2>
        <Grades item={item} />
      </div>
      {item.chapterTitle?.ar && <p className="text-base leading-8 text-[var(--accent-ink)]">{item.chapterTitle.ar}</p>}
      <article className={`${paper} px-3.5 py-4 sm:px-8 sm:py-7`}>
        <p style={amiri} className="whitespace-pre-line text-justify font-bold text-[clamp(1.5rem,6.6vw,1.9rem)] leading-[1.98] text-[#241e16] dark:text-[#fbf4e3]">
          {item.ar?.text || "(النص العربي غير متاح)"}
        </p>
      </article>
      <nav aria-label="التنقل بين الأحاديث" className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <button type="button" className={nav} disabled={!onPrevious} onClick={onPrevious}><ChevronRight size={16} /><span><span className="hidden min-[370px]:inline">الحديث </span>السابق</span></button>
        <span className="text-sm font-bold" dir="ltr">{position} / {total}</span>
        <button type="button" className={nav} disabled={!onNext} onClick={onNext}><span><span className="hidden min-[370px]:inline">الحديث </span>التالي</span><ChevronLeft size={16} /></button>
      </nav>
      {(translationAvailable || item.en?.text) && (
        <div>
          <button type="button" onClick={onTranslate} aria-expanded={translated}
            className={`${paper} inline-flex min-h-11 items-center gap-2 px-4 font-bold text-[var(--accent-ink)]`}>
            <Globe size={18} />{translated ? "إخفاء الترجمة الإنجليزية" : "عرض الترجمة الإنجليزية"}
          </button>
          {translated && translationAvailable && !translationText && <p role="status" className="mt-3">{translationError ? "تعذّر تحميل الترجمة. أخفِ الترجمة وأظهرها للمحاولة مجددًا." : "جاري تحميل الترجمة…"}</p>}
          {translated && (translationText || item.en?.text) && <p lang="en" dir="ltr" className={`${paper} mt-3 whitespace-pre-line p-4 text-start font-sans text-[17px] leading-8`}>{translationText || item.en.text}</p>}
        </div>
      )}
      {entry ? <Explanation entry={entry} /> : <p className="text-[15px] text-[hsl(var(--muted-foreground))]">لا يوجد شرح متاح لهذا الحديث</p>}
    </div>
  )
}
