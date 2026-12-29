"use client"

import { useEffect, useRef, useState } from "react"
import { ChevronLeft, X } from "lucide-react"
import { useBackStep } from "./use-back-step"
import { defaults, type Filters } from "./recitation-filters"
import s from "./recitation.module.css"

export function RecitationOptions({
  value,
  names,
  close,
  apply,
}: {
  value: Filters
  names: [string, number][]
  close: () => void
  apply: (next: Filters) => void
}) {
  const [draft, setDraft] = useState(value)
  const [expanded, expand] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  useBackStep(true, close, 20)
  useEffect(() => {
    const el = dialog.current!
    const overflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    el.showModal()
    return () => {
      el.close()
      document.body.style.overflow = overflow
    }
  }, [])
  const shown = names.filter(([name], i) => expanded || i < 4 || name === draft.narration)
  return (
    <dialog
      className={s.sheet}
      ref={dialog}
      dir="rtl"
      aria-labelledby="recitation-title"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className={s.sheetBody}>
        <header>
          <button aria-label="إغلاق التصفية" onClick={close}>
            <X size={19} />
          </button>
          <h2 id="recitation-title">تصفية القرّاء</h2>
          <button onClick={() => setDraft(defaults)}>إعادة ضبط</button>
        </header>
        <div className={s.sheetScroll}>
          <fieldset>
            <legend>الرواية</legend>
            <div className={s.radioList}>
              {["", ...shown.map(([name]) => name)].map((name) => (
                <label key={name}>
                  <input
                    type="radio"
                    name="riwaya"
                    checked={draft.narration === name}
                    onChange={() => setDraft({ ...draft, narration: name })}
                  />
                  {name || "كل الروايات"}
                </label>
              ))}
            </div>
            {names.length > 4 && (
              <button className={s.expand} aria-expanded={expanded} onClick={() => expand(!expanded)}>
                {expanded ? "عرض أقل" : "عرض كل الروايات"}
                <ChevronLeft size={17} />
              </button>
            )}
          </fieldset>
          <fieldset>
            <legend>اكتمال المصحف</legend>
            <div className={s.choices}>
              {(
                [
                  ["all", "الكل"],
                  ["full", "مصحف كامل"],
                  ["partial", "سور متفرقة"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  aria-pressed={draft.coverage === id}
                  onClick={() => setDraft({ ...draft, coverage: id })}
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>نوع التلاوة</legend>
            <div className={s.choices}>
              {["", "مرتل", "مجود", "معلم", "تلاوة مميزة", "حدر"].map((style) => (
                <button
                  key={style}
                  aria-pressed={draft.style === style}
                  onClick={() => setDraft({ ...draft, style })}
                >
                  {style || "الكل"}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
        <button className={s.apply} onClick={() => apply(draft)}>
          عرض القرّاء
        </button>
      </div>
    </dialog>
  )
}
