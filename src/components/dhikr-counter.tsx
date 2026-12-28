"use client"

import { getLocalDateKey } from "@/lib/local-date"
import * as React from "react"
import {
  CheckCircle2,
  ChevronLeft,
  Infinity as InfinityIcon,
  RotateCcw,
  Sparkles,
  Vibrate,
  VibrateOff,
  Volume2,
  VolumeX,
} from "lucide-react"
import { FloatingToast } from "@/components/floating-toast"
import { PrayerBeads } from "@/components/navigation-shortcuts"
import { toArabicNumeral } from "@/components/quran-reader/utils"

// نفس المفتاح المستخدم في Dashboard وغيره
const PROGRESS_STORAGE_KEY = "tmanina_progress"
const SOUND_PREF_KEY = "tmanina_tasbih_sound"

type ProgressData = {
  history: Record<string, number>
  lastDate?: string
}

type DhikrOption = {
  id: string
  text: string
  shortTitle: string
  label: string
  virtue: string
  defaultTarget: number
}

const DHIKR_OPTIONS: DhikrOption[] = [
  {
    id: "subhanallah",
    text: "سُبْحَانَ اللَّهِ",
    shortTitle: "سبحان الله",
    label: "تسبيحة",
    virtue: "تنزيهٌ لله تعالى عن كل نقص",
    defaultTarget: 33,
  },
  {
    id: "alhamdulillah",
    text: "الْحَمْدُ لِلَّهِ",
    shortTitle: "الحمد لله",
    label: "تحميدة",
    virtue: "تملأ الميزان شكرًا وثناءً",
    defaultTarget: 33,
  },
  {
    id: "allahuakbar",
    text: "اللَّهُ أَكْبَرُ",
    shortTitle: "الله أكبر",
    label: "تكبيرة",
    virtue: "تعظيمٌ لربّ العالمين",
    defaultTarget: 33,
  },
  {
    id: "tahlil",
    text: "لَا إِلَهَ إِلَّا اللَّهُ",
    shortTitle: "لا إله إلا الله",
    label: "تهليلة",
    virtue: "أفضل الذكر وكلمة التوحيد",
    defaultTarget: 100,
  },
  {
    id: "salat",
    text: "اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ",
    shortTitle: "الصلاة على النبي ﷺ",
    label: "صلاة على النبي ﷺ",
    virtue: "من صلّى عليّ واحدة صلّى الله عليه عشرًا",
    defaultTarget: 10,
  },
  {
    id: "sbhan_bihamdih",
    text: "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ",
    shortTitle: "سبحان الله وبحمده",
    label: "كلمتان خفيفتان",
    virtue: "ثقيلتان في الميزان حبيبتان إلى الرحمن",
    defaultTarget: 100,
  },
  {
    id: "la_elah_wa7dah",
    text: "لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ، وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ",
    shortTitle: "لا إله إلا الله وحده",
    label: "ذكر عظيم",
    virtue: "حرزٌ وفضلٌ عظيم في اليوم والليلة",
    defaultTarget: 10,
  },
  {
    id: "shahada",
    text: "أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللَّهُ وَأَشْهَدُ أَنَّ مُحَمَّدًا رَسُولُ اللَّهِ",
    shortTitle: "الشهادتان",
    label: "شهادة",
    virtue: "تجديدٌ للإيمان واليقين",
    defaultTarget: 5,
  },
  {
    id: "astaghfirullah",
    text: "أَسْتَغْفِرُ اللَّهَ",
    shortTitle: "أستغفر الله",
    label: "استغفار",
    virtue: "بابٌ للفرج والرزق والسكينة",
    defaultTarget: 100,
  },
  {
    id: "la_hawla",
    text: "لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ",
    shortTitle: "لا حول ولا قوة إلا بالله",
    label: "كنز من كنوز الجنة",
    virtue: "تفويضٌ واستعانةٌ بالله",
    defaultTarget: 100,
  },
  {
    id: "dhun_nun",
    text: "لَا إِلَهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ",
    shortTitle: "دعاء ذي النون",
    label: "دعاء الكرب",
    virtue: "دعوة نبي الله يونس عليه السلام",
    defaultTarget: 100,
  },
]

const QUICK_TARGETS = [33, 99, 100, 1000] as const
const BEAD_COUNT = 33

function readTodayDhikrCount(): number {
  if (typeof window === "undefined") return 0
  try {
    const today = getLocalDateKey()
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY)
    if (!raw) return 0
    const parsed: ProgressData = JSON.parse(raw)
    return typeof parsed?.history?.[today] === "number" ? parsed.history[today] : 0
  } catch {
    return 0
  }
}

// حفظ في localStorage للتقدم اليومي
function incrementDailyDhikr(step: number): number {
  if (typeof window === "undefined") return 0

  const today = getLocalDateKey() // YYYY-MM-DD
  let data: ProgressData = { history: {} }

  const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY)
  if (raw) {
    try {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) data = parsed
    } catch {
      data = { history: {} }
    }
  }
  if (!data.history || typeof data.history !== "object" || Array.isArray(data.history)) data.history = {}

  data.history[today] = (Number.isSafeInteger(data.history[today]) ? data.history[today] : 0) + step
  data.lastDate = today

  try {
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(data))
    window.dispatchEvent(new Event("tmanina-progress-updated"))
  } catch {
    // ignore storage errors
  }
  return data.history[today]
}

// Soft synthesized amber-bead click using Web Audio API (zero external audio files)
function playBeadClick(audioCtxRef: React.MutableRefObject<AudioContext | null>, completed: boolean) {
  if (typeof window === "undefined") return
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx()
    const ctx = audioCtxRef.current
    if (ctx.state === "suspended") void ctx.resume()

    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = "sine"
    osc.frequency.setValueAtTime(completed ? 660 : 420, now)
    osc.frequency.exponentialRampToValueAtTime(completed ? 880 : 180, now + (completed ? 0.16 : 0.045))
    gain.gain.setValueAtTime(completed ? 0.14 : 0.08, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + (completed ? 0.18 : 0.055))
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + (completed ? 0.19 : 0.06))
  } catch {
    // ignore audio restrictions
  }
}

export function DhikrCounter() {
  const [selectedId, setSelectedId] = React.useState(DHIKR_OPTIONS[0].id)
  const selectedIndex = DHIKR_OPTIONS.findIndex(d => d.id === selectedId)
  const selectedDhikr = DHIKR_OPTIONS[selectedIndex >= 0 ? selectedIndex : 0]

  const [target, setTarget] = React.useState(selectedDhikr.defaultTarget)
  const [count, setCount] = React.useState(0)
  const [rounds, setRounds] = React.useState(0)
  const [totals, setTotals] = React.useState<Record<string, number>>({})
  const [todayTotal, setTodayTotal] = React.useState(0)
  const [hasVibrated, setHasVibrated] = React.useState(false)
  const [isPressed, setIsPressed] = React.useState(false)
  const [rippleKey, setRippleKey] = React.useState(0)
  const [vibrationEnabled, setVibrationEnabled] = React.useState(true)
  const [soundEnabled, setSoundEnabled] = React.useState(false)
  const [toast, setToast] = React.useState<string | null>(null)
  const audioCtxRef = React.useRef<AudioContext | null>(null)
  const pressTimerRef = React.useRef<number | undefined>(undefined)

  const isInfinite = target === Number.MAX_SAFE_INTEGER
  const isCompleted = !isInfinite && count >= target
  const remaining = isInfinite ? "∞" : toArabicNumeral(Math.max(0, target - count))
  const totalForCurrent = totals[selectedId] ?? 0
  const progress = isInfinite
    ? ((count % BEAD_COUNT) / BEAD_COUNT) * 100
    : Math.min((count / Math.max(1, target)) * 100, 100)
  const litBeads = isInfinite
    ? count % BEAD_COUNT || (count > 0 ? BEAD_COUNT : 0)
    : Math.round((progress / 100) * BEAD_COUNT)

  React.useEffect(() => {
    setTodayTotal(readTodayDhikrCount())
    try {
      const savedVib = window.localStorage.getItem("vibrationEnabled")
      if (savedVib !== null) setVibrationEnabled(savedVib === "true")
      const savedSound = window.localStorage.getItem(SOUND_PREF_KEY)
      if (savedSound !== null) setSoundEnabled(savedSound === "true")
    } catch {
      // ignore
    }
    return () => {
      window.clearTimeout(pressTimerRef.current)
      audioCtxRef.current?.close().catch(() => {})
    }
  }, [])

  const toggleVibration = () => {
    const next = !vibrationEnabled
    setVibrationEnabled(next)
    try {
      window.localStorage.setItem("vibrationEnabled", String(next))
    } catch {
      // ignore
    }
  }

  const toggleSound = () => {
    const next = !soundEnabled
    setSoundEnabled(next)
    try {
      window.localStorage.setItem(SOUND_PREF_KEY, String(next))
    } catch {
      // ignore
    }
  }

  // إعادة الضبط عند تغيير الذكر
  React.useEffect(() => {
    setTarget(selectedDhikr.defaultTarget)
    setCount(0)
    setRounds(0)
    setHasVibrated(false)
  }, [selectedDhikr])

  const handleTasbeehTap = () => {
    if (isCompleted) return

    setIsPressed(true)
    setRippleKey(k => k + 1)
    window.clearTimeout(pressTimerRef.current)
    pressTimerRef.current = window.setTimeout(() => setIsPressed(false), 160)

    const nextValue = count + 1
    const reachedGoal = !isInfinite && nextValue === target

    if (vibrationEnabled && typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate(reachedGoal ? [70, 50, 130] : 28)
    }
    if (soundEnabled) {
      playBeadClick(audioCtxRef, reachedGoal)
    }

    const updatedToday = incrementDailyDhikr(1)
    setTodayTotal(updatedToday)
    setCount(nextValue)
    setTotals(prev => ({
      ...prev,
      [selectedId]: (prev[selectedId] ?? 0) + 1,
    }))

    if (reachedGoal && !hasVibrated) {
      setHasVibrated(true)
      setRounds(r => r + 1)
      setToast(`تقبّل الله! أتممت ${toArabicNumeral(target)} من «${selectedDhikr.shortTitle}»`)
    }
  }

  const handleQuickTargetChange = (num: number) => {
    setTarget(num)
    setHasVibrated(false)
    if (count > num) setCount(num)
  }

  const handleResetCurrent = () => {
    setCount(0)
    setHasVibrated(false)
  }

  const handleNextDhikr = () => {
    const nextIdx = (selectedIndex + 1) % DHIKR_OPTIONS.length
    setSelectedId(DHIKR_OPTIONS[nextIdx].id)
  }

  const ringRadius = 96
  const ringCircumference = 2 * Math.PI * ringRadius
  const ringOffset = ringCircumference - (ringCircumference * progress) / 100

  return (
    <div className="mx-auto w-full max-w-2xl">
      <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-xl">
        {/* LUXURY THEME-NATIVE HEADER (Mist Blue in Light, Obsidian Gold in Dark) */}
        <div className="relative overflow-hidden bg-gradient-to-bl from-[#284a69] via-[#365f84] to-[#4879a5] px-5 py-4 text-[#f2f8ff] dark:from-[#16130b] dark:via-[#261f11] dark:to-[#3f3218] dark:text-[#f6efe0]">
          <div className="pointer-events-none absolute -left-10 -top-10 h-36 w-36 rounded-full bg-[var(--ornament)]/20 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-12 right-6 h-32 w-32 rounded-full bg-white/10 blur-2xl" />

          <div className="relative flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/12 text-[var(--ornament)] shadow-inner">
                <PrayerBeads size={22} aria-hidden="true" />
              </div>
              <div>
                <h2 className="m-0 text-base font-extrabold tracking-tight text-white sm:text-lg">
                  سبحة إلكترونية
                </h2>
                <p className="m-0 mt-0.5 flex items-center gap-1.5 text-xs text-[var(--ornament)]">
                  <Sparkles size={12} aria-hidden="true" />
                  <span>ذكر اليوم: {toArabicNumeral(todayTotal)} تسبيحة</span>
                </p>
              </div>
            </div>

            {/* Tactile Sound, Haptic & Reset Controls */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleSound}
                className={`flex h-9 w-9 items-center justify-center rounded-xl border transition ${
                  soundEnabled
                    ? "border-[var(--ornament)]/60 bg-white/20 text-white"
                    : "border-white/15 bg-white/10 text-white/75 hover:bg-white/15"
                }`}
                title={soundEnabled ? "كتم صوت الخرز" : "تفعيل صوت الخرز الهادئ"}
                aria-label={soundEnabled ? "كتم صوت الخرز" : "تفعيل صوت الخرز الهادئ"}
              >
                {soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
              </button>
              <button
                type="button"
                onClick={toggleVibration}
                className={`flex h-9 w-9 items-center justify-center rounded-xl border transition ${
                  vibrationEnabled
                    ? "border-[var(--ornament)]/60 bg-white/20 text-white"
                    : "border-white/15 bg-white/10 text-white/75 hover:bg-white/15"
                }`}
                title={vibrationEnabled ? "تعطيل الاهتزاز" : "تفعيل الاهتزاز"}
                aria-label={vibrationEnabled ? "تعطيل الاهتزاز" : "تفعيل الاهتزاز"}
              >
                {vibrationEnabled ? <Vibrate size={17} /> : <VibrateOff size={17} />}
              </button>
              <button
                type="button"
                onClick={handleResetCurrent}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white/90 transition hover:bg-white/20"
                title="تصفير العداد الحالي"
                aria-label="تصفير العداد الحالي"
              >
                <RotateCcw size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* BODY */}
        <div className="space-y-5 p-4 sm:p-6">
          {/* HORIZONTAL DHIKR CHIPS */}
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="listbox" aria-label="اختيار الذكر">
            {DHIKR_OPTIONS.map(opt => {
              const active = opt.id === selectedId
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => setSelectedId(opt.id)}
                  className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                    active
                      ? "border-[hsl(var(--primary))] bg-[var(--action)] text-white shadow-sm"
                      : "border-border bg-background text-muted-foreground hover:border-[hsl(var(--primary))]/60 hover:text-foreground"
                  }`}
                >
                  {opt.shortTitle}
                </button>
              )
            })}
          </div>

          {/* CALLIGRAPHIC DHIKR PLAQUE */}
          <div className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-b from-[var(--tint)]/55 to-background px-4 py-4 text-center shadow-inner dark:from-[#1f1d18] dark:to-[#151412]">
            <div className="mb-1 flex items-center justify-center gap-2 text-[11px] font-bold text-[hsl(var(--primary))]">
              <span>۞</span>
              <span>{selectedDhikr.label}</span>
              <span>۞</span>
            </div>
            <h3
              className="m-0 text-xl font-bold leading-relaxed text-foreground sm:text-2xl"
              style={{ fontFamily: "HafsPreview, 'Amiri', serif" }}
            >
              {selectedDhikr.text}
            </h3>
            <p className="m-0 mt-1 text-[11.5px] text-muted-foreground">{selectedDhikr.virtue}</p>

            {/* 3 Micro Stat Pills */}
            <div className="mt-3.5 grid grid-cols-3 gap-2 border-t border-border/80 pt-3 text-xs">
              <div>
                <div className="text-[10.5px] text-muted-foreground">المتبقي</div>
                <div className="mt-0.5 font-extrabold text-foreground">{remaining}</div>
              </div>
              <div className="border-x border-border/80">
                <div className="text-[10.5px] text-muted-foreground">الدورات</div>
                <div className="mt-0.5 font-extrabold text-foreground">{toArabicNumeral(rounds)}</div>
              </div>
              <div>
                <div className="text-[10.5px] text-muted-foreground">إجمالي الذكر</div>
                <div className="mt-0.5 font-extrabold text-[hsl(var(--primary))]">
                  {toArabicNumeral(totalForCurrent)}
                </div>
              </div>
            </div>
          </div>

          {/* CENTERPIECE: SCULPTED 3D MISBAHA BEAD RING & TACTILE DOME */}
          <div className="flex flex-col items-center justify-center py-1">
            <div className="relative flex h-[252px] w-[252px] items-center justify-center sm:h-[272px] sm:w-[272px]">
              {/* Soft Ambient Theme Halo */}
              <div
                className={`pointer-events-none absolute inset-4 rounded-full blur-2xl transition-opacity duration-500 ${
                  isCompleted ? "bg-[hsl(var(--primary))]/35 opacity-100" : "bg-[hsl(var(--primary))]/20 opacity-80"
                }`}
              />

              {/* SVG 33-Bead Ring + Theme-Native Radial Progress */}
              <svg
                viewBox="0 0 260 260"
                className="pointer-events-none absolute inset-0 h-full w-full"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="tasbihThemeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="var(--ornament)" />
                    <stop offset="50%" stopColor="hsl(var(--primary))" />
                    <stop offset="100%" stopColor="var(--action)" />
                  </linearGradient>
                </defs>

                {/* Outer 33 Decorative Misbaha Beads */}
                {Array.from({ length: BEAD_COUNT }, (_, i) => {
                  const angle = (-90 + (i * 360) / BEAD_COUNT) * (Math.PI / 180)
                  const cx = 130 + 118 * Math.cos(angle)
                  const cy = 130 + 118 * Math.sin(angle)
                  const active = i < litBeads
                  const milestone = i % 11 === 0
                  return (
                    <circle
                      key={i}
                      cx={cx}
                      cy={cy}
                      r={milestone ? (active ? 4.4 : 3.6) : active ? 3.5 : 2.6}
                      fill={active ? "hsl(var(--primary))" : "currentColor"}
                      className={active ? "transition-all duration-200" : "text-border transition-all duration-200"}
                      opacity={active ? 1 : 0.65}
                    />
                  )
                })}

                {/* Progress Track */}
                <circle
                  cx="130"
                  cy="130"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="7"
                  className="text-border/70"
                />

                {/* Theme Progress Arc */}
                <circle
                  cx="130"
                  cy="130"
                  r={ringRadius}
                  fill="none"
                  stroke="url(#tasbihThemeGrad)"
                  strokeWidth="7.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  transform="rotate(-90 130 130)"
                  className="transition-all duration-300 ease-out"
                />
              </svg>

              {/* Expanding Theme Tap Ripple */}
              {rippleKey > 0 && (
                <span
                  key={rippleKey}
                  className="pointer-events-none absolute h-44 w-44 rounded-full border-2 border-[hsl(var(--primary))]/55 animate-ping"
                  style={{ animationDuration: "520ms", animationIterationCount: 1 }}
                  aria-hidden="true"
                />
              )}

              {/* Sculpted Tactile Tap Dome */}
              <button
                type="button"
                onClick={handleTasbeehTap}
                aria-label={`تسبيح ${selectedDhikr.shortTitle}، العدد الحالي ${count}`}
                className={`relative z-10 flex h-[176px] w-[176px] flex-col items-center justify-center rounded-full border-2 text-white shadow-[0_14px_34px_rgba(32,64,96,0.34),inset_0_2px_10px_rgba(255,255,255,0.22)] transition-transform duration-150 select-none touch-manipulation sm:h-[188px] sm:w-[188px] dark:shadow-[0_14px_34px_rgba(0,0,0,0.6),inset_0_2px_10px_rgba(242,214,155,0.2)] ${
                  isCompleted
                    ? "border-[var(--ornament)] bg-gradient-to-br from-[#2d587d] via-[#3e709c] to-[#1e3f5c] dark:from-[#a88234] dark:via-[#765f30] dark:to-[#4f3d1c]"
                    : "border-[var(--ornament)]/75 bg-gradient-to-br from-[#477aa8] via-[#365f84] to-[#23425f] hover:brightness-105 dark:border-[#dcc18a]/55 dark:from-[#5d4a24] dark:via-[#3e3117] dark:to-[#241c0d]"
                } ${isPressed ? "scale-[0.94]" : "scale-100"}`}
              >
                {/* Inner Delicate Ornament Ring */}
                <span
                  className="pointer-events-none absolute inset-2 rounded-full border border-white/25 dark:border-[#dcc18a]/30"
                  aria-hidden="true"
                />

                <span className="text-5xl font-black tracking-tight text-white drop-shadow-sm sm:text-6xl">
                  {toArabicNumeral(count)}
                </span>

                <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-black/20 px-3 py-0.5 text-[11px] font-bold text-[var(--ornament)]">
                  {isCompleted ? (
                    <>
                      <CheckCircle2 size={12} aria-hidden="true" />
                      <span>تقبّل الله</span>
                    </>
                  ) : (
                    <>
                      <span>الهدف:</span>
                      {isInfinite ? <InfinityIcon size={13} aria-hidden="true" /> : <span>{toArabicNumeral(target)}</span>}
                    </>
                  )}
                </span>

                {!isCompleted && (
                  <span className="mt-1 text-[10px] text-white/75">اضغط للتسبيح</span>
                )}
              </button>
            </div>

            {/* Post-Completion Action Strip */}
            {isCompleted && (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleResetCurrent}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[var(--action)] px-4 py-1.5 text-xs font-extrabold text-white shadow-sm transition hover:opacity-95"
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  <span>دورة جديدة</span>
                </button>
                <button
                  type="button"
                  onClick={handleNextDhikr}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-border bg-background px-4 py-1.5 text-xs font-extrabold text-foreground transition hover:border-[hsl(var(--primary))] hover:bg-[var(--tint)]"
                >
                  <span>الذكر التالي</span>
                  <ChevronLeft size={14} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          {/* TARGET SELECTOR + NEXT DHIKR */}
          <div className="flex flex-col items-center gap-3 border-t border-border pt-4">
            <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label="الهدف">
              {QUICK_TARGETS.map(num => {
                const active = target === num
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => handleQuickTargetChange(num)}
                    className={`min-h-9 min-w-12 rounded-xl border px-3 py-1 text-xs font-extrabold transition ${
                      active
                        ? "border-[hsl(var(--primary))] bg-[var(--action)] text-white shadow-sm"
                        : "border-border bg-background text-foreground hover:border-[hsl(var(--primary))]/60"
                    }`}
                  >
                    {toArabicNumeral(num)}
                  </button>
                )
              })}
              <button
                type="button"
                onClick={() => handleQuickTargetChange(Number.MAX_SAFE_INTEGER)}
                className={`inline-flex min-h-9 items-center gap-1 rounded-xl border px-3 py-1 text-xs font-extrabold transition ${
                  isInfinite
                    ? "border-[hsl(var(--primary))] bg-[var(--action)] text-white shadow-sm"
                    : "border-border bg-background text-foreground hover:border-[hsl(var(--primary))]/60"
                }`}
                title="عداد مفتوح"
                aria-label="عداد مفتوح"
              >
                <InfinityIcon size={15} aria-hidden="true" />
                <span>مفتوح</span>
              </button>
            </div>

            {!isCompleted && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetCurrent}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-1.5 text-xs font-bold text-muted-foreground transition hover:text-foreground"
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  <span>إعادة</span>
                </button>
                <button
                  type="button"
                  onClick={handleNextDhikr}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-1.5 text-xs font-bold text-foreground transition hover:border-[hsl(var(--primary))] hover:bg-[var(--tint)]"
                >
                  <span>الذكر التالي</span>
                  <ChevronLeft size={14} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <FloatingToast
        isVisible={toast !== null}
        message={toast ?? ""}
        variant="success"
        onClose={() => setToast(null)}
        autoCloseMs={2600}
      />
    </div>
  )
}
