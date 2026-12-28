"use client"

import * as React from "react"
import { Check, RotateCcw, RotateCw, Sparkles } from "lucide-react"
import { PrayerBeads } from "@/components/navigation-shortcuts"

type TasbihButton = {
  id: string
  text: string
  virtue: string
}

const ALL_BUTTONS: TasbihButton[] = [
  { id: "subhan", text: "سبحان الله", virtue: "تُحطّ بها الخطايا وتُرفع الدرجات" },
  { id: "hamd", text: "الحمد لله", virtue: "تملأ الميزان يوم القيامة" },
  { id: "akbar", text: "الله أكبر", virtue: "من أحب الكلام إلى الله" },
  { id: "tahlil", text: "لا إله إلا الله", virtue: "أفضل الذكر وأثقل في الميزان" },
  { id: "lahawla", text: "لا حول ولا قوة إلا بالله", virtue: "كنز من كنوز الجنة" },
  { id: "istighfar", text: "أستغفر الله", virtue: "مغفرة للذنوب وانشراح للصدر" },
]

const TARGET = 3
const ar = (n: number) => n.toLocaleString("ar-EG")

export function TasbihCircle({open}:{open?:()=>void}) {
  const [buttons, setButtons] = React.useState<TasbihButton[]>(ALL_BUTTONS)
  const [clickCount, setClickCount] = React.useState(0)
  const [isPressed, setIsPressed] = React.useState(false)
  const [allCompleted, setAllCompleted] = React.useState(false)
  const [completedDhikrs, setCompletedDhikrs] = React.useState<string[]>([])

  const selectedButton = buttons[0]
  const selectedDhikr = selectedButton.id

  const handleRotateButtons = React.useCallback(() => {
    setButtons(prev => {
      const next = prev.findIndex((item, index) => index > 0 && !completedDhikrs.includes(item.id))
      return next < 0 ? prev : [...prev.slice(next), ...prev.slice(0, next)]
    })
    setClickCount(0)
  }, [completedDhikrs])

  React.useEffect(() => {
    if (clickCount !== TARGET) return
    const timer = window.setTimeout(() => {
      if (completedDhikrs.length === ALL_BUTTONS.length) setAllCompleted(true)
      else handleRotateButtons()
    }, 480)
    return () => window.clearTimeout(timer)
  }, [clickCount, completedDhikrs, handleRotateButtons])

  const handleSelectDhikr = (id: string) => {
    if (completedDhikrs.includes(id) || id === selectedDhikr) return
    setButtons((prev) => {
      const idx = prev.findIndex((b) => b.id === id)
      if (idx <= 0) return prev
      return [...prev.slice(idx), ...prev.slice(0, idx)]
    })
    setClickCount(0)
  }

  const handleCircleClick = () => {
    if (clickCount >= TARGET || completedDhikrs.includes(selectedDhikr)) return

    setIsPressed(true)
    setTimeout(() => setIsPressed(false), 180)

    if (typeof navigator !== "undefined" && navigator.vibrate) {
      try {
        navigator.vibrate(45)
      } catch {
        // ignore
      }
    }

    const newCount = clickCount + 1

    if (newCount >= TARGET) {
      setClickCount(TARGET)

      if (typeof navigator !== "undefined" && navigator.vibrate) {
        try {
          navigator.vibrate([90, 45, 90])
        } catch {
          // ignore
        }
      }

      setCompletedDhikrs([...completedDhikrs, selectedDhikr])
    } else {
      setClickCount(newCount)
    }
  }

  const handleReset = () => {
    setClickCount(0)
    setAllCompleted(false)
    setButtons(ALL_BUTTONS)
    setCompletedDhikrs([])
  }

  return (
    <section
      dir="rtl"
      className="mb-16 overflow-hidden rounded-3xl lg:mb-0 border border-[hsl(var(--border))] bg-[hsl(var(--card))] text-[hsl(var(--card-foreground))] shadow-sm"
    >
      {open&&<button onClick={open} className="flex w-full items-center justify-between gap-3 bg-gradient-to-l from-[#153553] to-[#315e81] px-4 py-3 text-start text-white dark:from-[#392e19] dark:to-[#554321]">
        <span className="flex items-center gap-3"><PrayerBeads size={24}/><span className="text-base font-bold">المسبحة الإلكترونية</span></span>
        <span className="rounded-full bg-white/15 px-3 py-1.5 text-sm font-bold">فتح ‹</span>
      </button>}
      {/* Premium Header */}
      <div className="flex items-center justify-between gap-2 bg-gradient-to-l from-[var(--tint)] via-[var(--tint)]/55 to-transparent px-3 py-3.5 sm:px-5 dark:from-[hsl(var(--primary)/0.16)] dark:to-transparent">
        <div className="flex items-center gap-2.5">
          <div className="grid size-10 shrink-0 place-items-center rounded-2xl bg-[hsl(var(--card))] text-[hsl(var(--primary))] shadow-sm ring-1 ring-[hsl(var(--border))]">
            <PrayerBeads size={20} aria-hidden="true" />
          </div>
          <div>
            <h4 className="m-0 text-lg font-extrabold text-[hsl(var(--foreground))]">
              حلقة تسبيح
            </h4>
            <p className="m-0 text-xs font-semibold text-[hsl(var(--muted-foreground))]">
              أتممت {ar(completedDhikrs.length)} من {ar(ALL_BUTTONS.length)} أذكار
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {!allCompleted && completedDhikrs.length < ALL_BUTTONS.length - 1 && (
            <button
              type="button"
              onClick={handleRotateButtons}
              title="تبديل الذكر"
              aria-label="تدوير الأذكار"
              className="grid size-10 place-items-center rounded-full border border-[hsl(var(--border))] bg-[hsl(var(--card))] text-[hsl(var(--foreground))] transition hover:border-[hsl(var(--primary))] hover:bg-[var(--tint)] active:scale-95"
            >
              <RotateCw size={15} aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={handleReset}
            title="إعادة الحلقة"
            aria-label="إعادة تعيين حلقة التسبيح"
            className="grid size-10 place-items-center rounded-full border border-[hsl(var(--border))] bg-[hsl(var(--card))] text-[hsl(var(--muted-foreground))] transition hover:border-[hsl(var(--primary))] hover:text-[hsl(var(--foreground))] active:scale-95"
          >
            <RotateCcw size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* 6-step progress strip */}
      <div className="flex items-center gap-1.5 px-5 pt-3">
        {ALL_BUTTONS.map((item) => {
          const done = completedDhikrs.includes(item.id)
          const current = !allCompleted && item.id === selectedDhikr
          return (
            <span
              key={item.id}
              className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
                done
                  ? "bg-emerald-500"
                  : current
                    ? "bg-[hsl(var(--primary))]"
                    : "bg-[hsl(var(--muted))]"
              }`}
            />
          )
        })}
      </div>

      {/* Content */}
      <div className="px-3 py-5 sm:px-5">
        {!allCompleted ? (
          <div className="flex flex-col items-center gap-4 md:flex-row md:justify-center md:gap-8">
            {/* Central Interactive Ring */}
            <div className="flex flex-col items-center">
              <button
                type="button"
                onClick={handleCircleClick}
                aria-label={`${selectedButton.text} — ${ar(clickCount)} من ${ar(TARGET)}`}
                className={`relative flex size-[210px] select-none touch-manipulation items-center justify-center rounded-full transition-transform duration-200 active:scale-95 sm:size-[228px] ${
                  isPressed ? "scale-[0.97]" : "hover:scale-[1.01]"
                }`}
              >
                {/* Soft inner radial glow */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-4 rounded-full bg-gradient-to-b from-[var(--tint)] to-[hsl(var(--card))] shadow-inner ring-1 ring-[hsl(var(--primary)/0.18)] dark:from-[hsl(var(--primary)/0.16)] dark:to-[hsl(var(--card))]"
                />

                {/* Progress ring */}
                <svg
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 size-full"
                  viewBox="0 0 220 220"
                  preserveAspectRatio="xMidYMid meet"
                >
                  {Array.from({ length: TARGET }, (_, segmentIndex) => {
                    const radius = 102
                    const centerX = 110
                    const centerY = 110
                    const arcAngle = 360 / TARGET - 12
                    const gapAngle = 12
                    const startAngle = -90 + segmentIndex * (arcAngle + gapAngle)
                    const endAngle = startAngle + arcAngle
                    const startRad = (startAngle * Math.PI) / 180
                    const endRad = (endAngle * Math.PI) / 180
                    const x1 = centerX + radius * Math.cos(startRad)
                    const y1 = centerY + radius * Math.sin(startRad)
                    const x2 = centerX + radius * Math.cos(endRad)
                    const y2 = centerY + radius * Math.sin(endRad)
                    const active = clickCount > segmentIndex

                    return (
                      <g key={segmentIndex}>
                        <path
                          d={`M ${x1} ${y1} A ${radius} ${radius} 0 0 1 ${x2} ${y2}`}
                          fill="none"
                          stroke="hsl(var(--border))"
                          strokeWidth="7"
                          opacity="0.7"
                          strokeLinecap="round"
                        />
                        {active && (
                          <path
                            d={`M ${x1} ${y1} A ${radius} ${radius} 0 0 1 ${x2} ${y2}`}
                            fill="none"
                            stroke="hsl(var(--primary))"
                            strokeWidth="7"
                            strokeLinecap="round"
                            className="transition-all duration-300"
                          />
                        )}
                      </g>
                    )
                  })}
                </svg>

                {/* Center Dhikr Text & Count */}
                <span className="relative z-10 flex max-w-[74%] flex-col items-center text-center">
                  <span
                    className="text-2xl font-bold leading-snug text-[hsl(var(--foreground))] sm:text-[1.7rem]"
                    style={{ fontFamily: "var(--font-amiri), Amiri, serif" }}
                  >
                    {selectedButton.text}
                  </span>
                  <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-[var(--action)] px-4 py-0.5 text-base font-extrabold text-white shadow-sm dark:bg-[hsl(var(--primary))] dark:text-[#1c1608]">
                    {ar(clickCount)} من {ar(TARGET)}
                  </span>
                </span>
              </button>

              <p className="m-0 mt-2.5 text-center text-sm font-semibold text-[hsl(var(--muted-foreground))]">
                {selectedButton.virtue}
              </p>
            </div>

            {/* Interactive Dhikr Chips List */}
            <div className="grid w-full max-w-xs grid-cols-2 gap-2 md:grid-cols-1">
              {ALL_BUTTONS.map((button) => {
                const isCurrent = button.id === selectedDhikr
                const isDone = completedDhikrs.includes(button.id)
                return (
                  <button
                    key={button.id}
                    type="button"
                    aria-pressed={isCurrent}
                    disabled={isDone}
                    onClick={() => handleSelectDhikr(button.id)}
                    className={`flex min-h-12 items-center justify-center gap-1 rounded-2xl border px-2 py-2 text-center text-base font-bold leading-6 transition md:justify-between md:px-4 ${
                      isDone
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 opacity-80 dark:text-emerald-300"
                        : isCurrent
                          ? "border-[hsl(var(--primary))] bg-[var(--action)] text-white shadow-sm dark:bg-[hsl(var(--primary))] dark:text-[#1c1608]"
                          : "border-[hsl(var(--border))] bg-[hsl(var(--background))] text-[hsl(var(--foreground))] hover:border-[hsl(var(--primary)/0.45)] hover:bg-[var(--tint)]"
                    }`}
                  >
                    <span style={{ fontFamily: "var(--font-amiri), Amiri, serif" }} className="text-lg">{button.text}</span>
                    {isDone ? (
                      <Check className="size-4 shrink-0" aria-hidden="true" />
                    ) : isCurrent ? (
                      <span className="size-2 shrink-0 rounded-full bg-current" />
                    ) : null}
                  </button>
                )
              })}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center py-6 text-center">
            <div className="mb-3 grid size-16 place-items-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <Sparkles className="size-8" aria-hidden="true" />
            </div>
            <h3
              className="m-0 text-3xl font-extrabold gradient-text"
              style={{ fontFamily: "var(--font-amiri), Amiri, serif" }}
            >
              تمّ بحمد الله
            </h3>
            <p className="m-0 mt-2 text-sm text-[hsl(var(--muted-foreground))]">
              تقبّل الله ذكرك وجعله في ميزان حسناتك
            </p>
            <button
              type="button"
              onClick={handleReset}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[var(--action)] px-6 py-2.5 text-sm font-extrabold text-white shadow-md transition hover:opacity-95 active:scale-95 dark:bg-[hsl(var(--primary))] dark:text-[#1c1608]"
            >
              <RotateCw size={16} aria-hidden="true" />
              <span>أعد التسبيح</span>
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
