"use client"

import { useEffect, useState } from "react"
import dynamic from "next/dynamic"
import { ArrowLeft, CircleCheck } from "lucide-react"
import { books, downloadStore, type Edition } from "./books"
import s from "./reading.module.css"

const Reader = dynamic(() => import("./reader"), { ssr: false })

export function RiyadShelf({ online }: { online: boolean | null }) {
  const [active, setActive] = useState<Edition>()
  const [saved, setSaved] = useState<Edition[]>([])
  useEffect(() => {
    if (active) return
    let current = true
    Promise.all(([9260, 2348] as const).map(async id => {
      const file = await downloadStore(id, "get").catch(() => undefined)
      return file ? [id] : []
    })).then(values => { if (current) setSaved(values.flat()) })
    return () => { current = false }
  }, [active])

  return (
    <section aria-label="رياض الصالحين وشرحه">
      <h3 className="mb-3 flex items-center gap-2 text-lg font-bold">رياض الصالحين وشرحه
        <span className="rounded-full bg-[var(--tint)] px-2.5 py-1 text-xs text-[hsl(var(--primary))]">تجريبي</span>
      </h3>
      <div className="grid gap-3 md:grid-cols-2">
        {([9260, 2348] as const).map(id => (
          <button key={id} type="button" className={s.book} disabled={online === false && !saved.includes(id)}
            onClick={() => setActive(id)}>
            <span aria-hidden className={s.cover} data-blue={id === 9260}>
              <span>✧</span>{id === 9260 && <small>شرح</small>}رياض<br />الصالحين<span>✧</span>
            </span>
            <span className="flex min-w-0 flex-col items-start gap-1">
              <span className="text-sm font-bold text-[hsl(var(--primary))]">{books[id].subtitle}</span>
              <strong className="text-lg leading-7">{books[id].title}</strong>
              <span className="text-sm leading-6 text-[hsl(var(--muted-foreground))]">{books[id].author}</span>
              <span className="mt-1 flex items-center gap-2 text-sm font-bold text-[hsl(var(--primary))]">
                {saved.includes(id) ? <><CircleCheck size={16} /> محفوظ للقراءة</> : online === false ? "يحتاج اتصالًا" : "فتح الكتاب"}
                <ArrowLeft size={16} />
              </span>
            </span>
          </button>
        ))}
      </div>
      {active && <Reader book={active} close={() => setActive(undefined)} />}
    </section>
  )
}
