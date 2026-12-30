"use client"

import { useLanguage } from "@/components/language-provider"
import { openShare } from "@/lib/share-card"

import React from "react"
import { BookOpen, ChevronDown, Copy, EyeOff, RefreshCw, Share2, X } from "lucide-react"
import cards from "./opening-cards.json"
import { useTextMushaf } from "@/components/quran-reader/use-text-mushaf"
import { FloatingToast } from "@/components/floating-toast"

const preference = "opening-reflection-v1"
function read() {
  try {
    return localStorage.getItem(preference)
  } catch {
    return null
  }
}
function save(value: string) {
  try {
    localStorage.setItem(preference, value)
    window.dispatchEvent(new Event("tmanina-opening-changed"))
    return true
  } catch {
    return false
  }
}
export function OpeningSetting() {
  const { t } = useLanguage()
  const [enabled, setEnabled] = React.useState(() => read() !== "off")
  const [error, setError] = React.useState(false)
  React.useEffect(() => {
    const sync = () => setEnabled(read() !== "off")
    window.addEventListener("tmanina-opening-changed", sync)
    window.addEventListener("storage", sync)
    return () => {
      window.removeEventListener("tmanina-opening-changed", sync)
      window.removeEventListener("storage", sync)
    }
  }, [])
  return (
    <label className="flex items-center gap-3 rounded-2xl bg-card border p-4">
      <BookOpen className="text-primary shrink-0" />
      <span className="grow">
        <b>{t("تذكير عند فتح التطبيق")}</b>
        <span className="block text-sm text-muted-foreground">{t("آية وحديث بالتناوب على الرئيسية")}</span>
        {error && <span role="status">{t("تعذّر حفظ التفضيل")}</span>}
      </span>
      <input
        type="checkbox"
        checked={enabled}
        className="size-5 shrink-0 accent-[var(--action)]"
        onChange={() => {
          const ok = save(enabled ? "off" : "verse")
          setError(!ok)
        }}
      />
    </label>
  )
}

type Card = (typeof cards.verses)[number] | (typeof cards.hadiths)[number]
function pick(verse: boolean, previous?: Card) {
  const options: Card[] = verse ? cards.verses : cards.hadiths
  const eligible = options.filter((c) => c !== previous)
  return eligible[Math.floor(Math.random() * eligible.length)] || options[0]
}
// A browser can reload the page automatically during PWA activation.
// Carry the visible choice across that reload without advancing the rotation twice.
const resumeKey = "opening-reflection-reload"
function resumeChoice() {
  try {
    const ref = sessionStorage.getItem(resumeKey)
    sessionStorage.removeItem(resumeKey)
    if (
      !ref ||
      (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming)?.type !==
        "reload"
    )
      return
    return [...cards.verses, ...cards.hadiths].find((item) => item.ref === ref)
  } catch {
    return
  }
}

export function OpeningReminder({ home, blocked }: { home: boolean; blocked: boolean }) {
  const { dir, t } = useLanguage()
  const [card, setCard] = React.useState<Card | null>(null)
  const started = React.useRef(false)
  const dialog = React.useRef<HTMLDialogElement>(null)
  const { reader, openReader } = useTextMushaf()
  const [notice, setNotice] = React.useState("")
  React.useEffect(() => {
    if (!home || window.location.hash) {
      started.current = true
      setCard(null)
      return
    }
    if (
      blocked ||
      started.current ||
      typeof HTMLDialogElement === "undefined" ||
      !HTMLDialogElement.prototype.showModal
    )
      return
    started.current = true
    const next = read()
    if (next === "off") return
    const previous = resumeChoice()
    if (previous) {
      setCard(previous)
      return
    }
    const verse = next !== "hadith"
    setCard(pick(verse))
    save(verse ? "hadith" : "verse")
  }, [home, blocked])
  React.useEffect(() => {
    if (!card || !navigator.serviceWorker) return
    const remember = () => {
      try {
        sessionStorage.setItem(resumeKey, card.ref)
      } catch {}
    }
    navigator.serviceWorker.addEventListener("controllerchange", remember)
    return () => navigator.serviceWorker.removeEventListener("controllerchange", remember)
  }, [card])
  React.useEffect(() => {
    const el = dialog.current
    if (!el || !card || blocked) return
    el.showModal()
    const previous = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      el.close()
      document.body.style.overflow = previous
    }
  }, [!!card, blocked])
  if (!card || blocked) return reader
  const verse = "page" in card
  const ref = verse
    ? "سورة " + card.name + " • آية " + card.ref.split(":")[1]
    : card.grade + " • " + card.source
  const content = card.text + "\n" + ref + "\nطمأنينة"
  async function send(share: boolean) {
    try {
      if (share && card) return openShare({ title: verse ? "آية اليوم" : "حديث اليوم", text: card.text, source: ref, copyText: content })
      await navigator.clipboard.writeText(content)
      setNotice("تم نسخ النص مع المصدر")
    } catch (e) {
      if ((e as Error).name !== "AbortError") setNotice("تعذّرت المشاركة أو النسخ")
    }
  }
  const button =
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border bg-card px-3 font-bold active:scale-95"
  return (
    <dialog
      ref={dialog}
      dir={dir}
      aria-labelledby="opening-title"
      onCancel={() => setCard(null)}
      onClick={(e) => {
        if (e.target === dialog.current) setCard(null)
      }}
      className="m-auto w-[94vw] max-w-md max-h-[90dvh] overflow-y-auto rounded-[26px] bg-card text-foreground shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-sm"
    >
      <div>
        <header className="flex items-center gap-3 bg-gradient-to-l from-[var(--tint)] to-[hsl(var(--primary)/0.04)] p-4 border-b">
          <span className="grid size-12 place-items-center rounded-2xl bg-card/80 text-primary">
            <BookOpen />
          </span>
          <div className="grow">
            <p className="text-sm text-muted-foreground">
              {verse ? t("آية كريمة وتفسيرها") : t("من هدي النبي ﷺ")}
            </p>
            <h2 id="opening-title" className="text-xl font-extrabold">
              {verse ? t("آية اليوم") : t("حديث اليوم")}
            </h2>
          </div>
          <button
            className="grid size-11 place-items-center rounded-full focus-visible:outline-primary focus-visible:bg-card"
            aria-label={t("إغلاق التذكير")}
            onClick={() => setCard(null)}
          >
            <X />
          </button>
        </header>
        <div className="space-y-3 p-4">
          <div dir="rtl" lang="ar" className="rounded-3xl border bg-[hsl(var(--primary)/0.04)] px-4 py-5 text-center">
            <p
              style={{ fontFamily: verse ? "var(--type-amiri)" : "var(--font-amiri)", lineHeight: 1.95 }}
              className={verse ? "text-[26px]" : "text-[21px]"}
            >
              {verse ? "﴿ " + card.text + " ﴾" : card.text}
            </p>
            <p className="inline-block mt-3 rounded-2xl border bg-card px-3 py-1 text-sm font-bold text-primary">
              {ref}
            </p>
          </div>
          <details key={card.ref} className="group rounded-2xl border bg-muted/40 p-3">
            <summary className="flex items-center cursor-pointer gap-2 min-h-10">
              <BookOpen size={17} />
              <b className="grow">{verse ? t("التفسير") : t("شرح الحديث")}</b>
              <span className="text-sm text-primary">
                {verse ? t("التفسير الميسّر") : t("موسوعة الأحاديث")}
              </span>
              <ChevronDown size={18} className="group-open:rotate-180" />
            </summary>
            <p dir="rtl" lang="ar" className="pt-2 text-[17px] leading-8">{card.details}</p>
          </details>
          <div className="flex gap-2">
            {verse ? (
              <button
                className={button + " grow bg-[var(--tint)]"}
                onClick={() => {
                  setCard(null)
                  openReader({ page: card.page })
                }}
              >
                {t("اقرأ في المصحف")}
              </button>
            ) : (
              <a
                className={button + " grow"}
                target="_blank"
                rel="noopener noreferrer"
                href={"https://hadeethenc.com/ar/browse/hadith/" + card.ref}
              >
                {t("مصدر الحديث")}
              </a>
            )}
            <button className={button} aria-label={t("نسخ")} onClick={() => void send(false)}>
              <Copy size={18} />
            </button>
            <button className={button} aria-label={t("مشاركة")} onClick={() => void send(true)}>
              <Share2 size={18} />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              className={button}
              onClick={() => {
                setCard(pick(verse, card))
                dialog.current?.scrollTo(0, 0)
              }}
            >
              <RefreshCw size={16} />
              {t("تذكير آخر")}
            </button>
            <button
              className="rounded-2xl bg-[var(--action)] text-white font-bold"
              onClick={() => setCard(null)}
            >
              {t("حسنًا")}
            </button>
          </div>
          <button
            className="flex items-center justify-center w-full gap-2 min-h-10 text-muted-foreground"
            onClick={() => {
              if (save("off")) setCard(null)
              else setNotice("تعذّر حفظ التفضيل")
            }}
          >
            <EyeOff size={17} />
            {t("لا تظهر مرة أخرى")}
          </button>
          <p className="text-center text-sm text-muted-foreground">
            {t("يمكنك تغيير اختيارك من صفحة تذكيرات")}
          </p>
        </div>
        <FloatingToast message={notice} isVisible={!!notice} onClose={() => setNotice("")} />
      </div>
    </dialog>
  )
}
