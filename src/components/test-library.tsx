"use client"

import * as React from "react"
import { FloatingToast } from "@/components/floating-toast"
import { optionalAsset } from "@/lib/android-test"

type Catalog = { version: number; sections: { title: string; books: { title: string; text: string }[] }[] }
const key = "tmanina_test_text_catalog_v1"

export function parseCatalog(raw: string): Catalog | null {
  if (raw.length > 500_000) return null
  const title = (v: unknown) => typeof v === "string" && v.trim().length > 0 && v.length <= 100
  try {
    const data: Catalog = JSON.parse(raw)
    if (!Number.isSafeInteger(data.version) || data.version < 1 || !Array.isArray(data.sections) ||
      data.sections.length > 30 || !data.sections.every(section => title(section.title) &&
        Array.isArray(section.books) && section.books.length <= 100 && section.books.every(book =>
          title(book.title) && typeof book.text === "string" && book.text.trim().length > 0))) return null
    return data
  } catch { return null }
}

export function TestLibrary() {
  const [catalog, setCatalog] = React.useState<Catalog | null>(null)
  const [update, setUpdate] = React.useState<Catalog | null>(null)
  const [error, setError] = React.useState(false)

  React.useEffect(() => {
    if (document.documentElement.dataset.pushEnv !== "testing") return
    let saved: Catalog | null = null
    try { saved = parseCatalog(localStorage.getItem(key) || "") } catch { /* read-only storage */ }
    setCatalog(saved)
    const controller = new AbortController()
    const check = async () => {
      if (!navigator.onLine) return
      try {
        const response = await fetch(optionalAsset("/downloads/library-v1.json"), {
          cache: "no-cache", credentials: "omit", redirect: "error", signal: controller.signal,
        })
        if (!response.ok || Number(response.headers.get("content-length")) > 2_000_000) return
        const next = parseCatalog(await response.text())
        if (!controller.signal.aborted && next && next.version > (saved?.version || 0)) setUpdate(next)
      } catch { /* The saved edition stays available offline. */ }
    }
    void check()
    return () => controller.abort()
  }, [])

  function apply() {
    if (!update) return
    try {
      localStorage.setItem(key, JSON.stringify(update))
      setCatalog(update)
      setUpdate(null)
    } catch { setError(true) }
  }

  if (!catalog && !update) return null
  return (
    <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
      {update && <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-bold">تحديث متاح لمحتوى المكتبة · {update.version}</span>
        <button type="button" className="min-h-11 rounded-xl bg-[var(--tint)] px-3 text-sm font-bold" onClick={apply}>تحديث المحتوى</button>
      </div>}
      {catalog?.sections.map((section, i) => <div key={i}>
        <h3 className="mb-2 font-bold">{section.title === "دليل طمأنينة TEST" ? "دليل طمأنينة" : section.title}</h3>
        {section.books.map((book, j) => <details key={j}>
          <summary className="cursor-pointer py-2 text-sm font-bold">{book.title}</summary>
          <p className="whitespace-pre-wrap break-words leading-8">{book.text}</p>
        </details>)}
      </div>)}
      <FloatingToast isVisible={error} onClose={() => setError(false)} variant="warning" message="تعذّر حفظ التحديث. تحقق من مساحة الجهاز." />
    </section>
  )
}
