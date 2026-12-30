"use client"

import { useLanguage } from "@/components/language-provider"
import { useEffect, useState } from "react"
import { TestLibrary } from "@/components/test-library"
import dynamic from "next/dynamic"
import { ArrowLeft, CircleCheck, Heart } from "lucide-react"
import { ar, books, downloadStore, type Edition } from "./books"
import s from "./reading.module.css"

const Reader = dynamic(() => import("./reader"), { ssr: false })

function readSavedFavoriteCount(book: Edition): number {
  if (typeof window === "undefined") return 0
  try {
    const raw = window.localStorage.getItem(`tmanina.reader.${book}.v1`)
    if (!raw) return 0
    const data = JSON.parse(raw)
    if (!data || typeof data !== "object") return 0
    const favCount = Array.isArray(data.favoriteKeys)
      ? data.favoriteKeys.length
      : Array.isArray(data.favorites)
        ? data.favorites.length
        : 0
    const marksCount = Array.isArray(data.marks) ? data.marks.length : 0
    return favCount + marksCount
  } catch {
    return 0
  }
}

export function RiyadShelf({ online }: { online: boolean | null }) {
  const { t } = useLanguage()
  const [active, setActive] = useState<{ book: Edition; initialPanel?: "marks" }>()
  const [saved, setSaved] = useState<Edition[]>([])
  const [favCounts, setFavCounts] = useState<Record<Edition, number>>({ 9260: 0, 2348: 0 })

  useEffect(() => {
    if (active) return
    let current = true
    setFavCounts({
      9260: readSavedFavoriteCount(9260),
      2348: readSavedFavoriteCount(2348),
    })
    Promise.all(([9260, 2348] as const).map(async id => {
      const file = await downloadStore(id, "get").catch(() => undefined)
      return file ? [id] : []
    })).then(values => { if (current) setSaved(values.flat()) })
    return () => { current = false }
  }, [active])

  return (
    <>
    <section aria-label={t("رياض الصالحين وشرحه")}>
      <h3 className="mb-3 flex items-center gap-2 text-lg font-bold">{t("رياض الصالحين وشرحه")}
        <span className="rounded-full bg-[var(--tint)] px-2.5 py-1 text-xs text-[hsl(var(--primary))]">{t("تجريبي")}</span>
      </h3>
      <div className="grid gap-3 md:grid-cols-2">
        {([9260, 2348] as const).map(id => {
          const disabled = online === false && !saved.includes(id)
          const count = favCounts[id]
          return (
            <div
              key={id}
              role="button"
              tabIndex={disabled ? -1 : 0}
              aria-disabled={disabled}
              className={`${s.book} ${disabled ? "pointer-events-none opacity-70" : "cursor-pointer"}`}
              onClick={() => !disabled && setActive({ book: id })}
              onKeyDown={(e) => {
                if (!disabled && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault()
                  setActive({ book: id })
                }
              }}
            >
              <span aria-hidden className={s.cover} data-blue={id === 9260}>
                <img
                  src={`/books/cover-${id}.jpg`}
                  alt=""
                  loading="lazy"
                  className={s.coverImg}
                />
                <span className={s.coverTitle}>
                  {id === 9260 && <small>{t("شرح")}</small>}
                  رياض<br />الصالحين
                </span>
              </span>
              <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
                <span className="text-sm font-bold text-[hsl(var(--primary))]">{t(books[id].subtitle)}</span>
                <strong className="text-lg leading-7" dir="rtl" lang="ar">{books[id].title}</strong>
                <span className="text-sm leading-6 text-[hsl(var(--muted-foreground))]">{books[id].author}</span>
                <span className="mt-1 flex flex-wrap items-center gap-2 text-sm font-bold text-[hsl(var(--primary))]">
                  {saved.includes(id) ? <><CircleCheck size={16} /> {t("محفوظ للقراءة")}</> : online === false ? t("يحتاج اتصالًا") : t("فتح الكتاب")}
                  <ArrowLeft size={16} />
                </span>
                {count > 0 && !disabled && (
                  <button
                    type="button"
                    className={s.shelfFav}
                    onClick={(e) => {
                      e.stopPropagation()
                      setActive({ book: id, initialPanel: "marks" })
                    }}
                  >
                    <Heart size={14} fill="currentColor" />
                    <span>{t("المفضلة (")}{ar(count)})</span>
                  </button>
                )}
              </span>
            </div>
          )
        })}
      </div>
      {active && (
        <Reader
          book={active.book}
          initialPanel={active.initialPanel}
          close={() => setActive(undefined)}
        />
      )}
    </section>
    <TestLibrary />
    </>
  )
}
