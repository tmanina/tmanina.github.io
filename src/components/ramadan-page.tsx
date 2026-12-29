"use client"

import { openShare } from "@/lib/share-card"

import * as React from "react"
import {
  ArrowRight,
  CalendarHeart,
  Check,
  CheckCircle2,
  ChevronLeft,
  Copy,
  Flame,
  HeartHandshake,
  Sparkles,
  Sun,
} from "lucide-react"
import { FloatingToast, type ToastVariant } from "@/components/floating-toast"
import { RamadanSky } from "@/components/ramadan-sky"
import styles from "./ramadan.module.css"
import { toArabicNumeral } from "@/components/quran-reader/utils"
import {
  computePrepStreak,
  getCairoDateKey,
  getRamadanSeason,
  loadRamadanPrepState,
  RAMADAN_DAILY_TASKS,
  RAMADAN_EVENT,
  saveRamadanPrepState,
  toggleDailyRamadanTask,
  toggleFastingDay,
  type RamadanPrepState,
} from "@/lib/ramadan"

interface RamadanPageProps {
  onBack: () => void
  onNavigate: (tab: string, id?: string) => void
}

const RAMADAN_DUAS = [
  "اللَّهُمَّ سَلِّمْنِي لِرَمَضَانَ، وَسَلِّمْ رَمَضَانَ لِي، وَتَسَلَّمْهُ مِنِّي مُتَقَبَّلًا.",
  "اللَّهُمَّ بَلِّغْنَا رَمَضَانَ لَا فَاقِدِينَ وَلَا مَفْقُودِينَ، وَأَعِنَّا فِيهِ عَلَى الصِّيَامِ وَالْقِيَامِ وَغَضِّ الْبَصَرِ وَحِفْظِ اللِّسَانِ.",
  "اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنَّا.",
]

const FASTING_SUNAN = [
  {
    title: "صيام الإثنين والخميس",
    desc: "تُعرض فيهما الأعمال على الله تعالى، وكان النبي ﷺ يتحرّى صيامهما لتهيئة النفس على الصبر والطاعة.",
    badge: "أسبوعيًا",
  },
  {
    title: "صيام الأيام البيض (١٣، ١٤، ١٥ هجري)",
    desc: "صيام ثلاثة أيام من كل شهر هجري يعدل صيام الدهر كله، وهو خير تدريب قبل شهر الصيام.",
    badge: "شهريًا",
  },
  {
    title: "الإكثار من الصيام في شعبان",
    desc: "شهرٌ يغفل عنه الناس بين رجب ورمضان، وفيه تُرفع الأعمال إلى رب العالمين، وكان النبي ﷺ يُكثر الصيام فيه.",
    badge: "سُنة شعبان",
  },
]

const EID_SUNAN = [
  "التكبير من غروب شمس آخر يوم في رمضان حتى صلاة العيد.",
  "الاغتسال والتطيّب ولبس أحسن الثياب وأكل تمرات وترًا قبل الخروج لصلاة العيد.",
  "صلة الرحم وتهنئة الأهل والأحباب بقول: «تقبّل الله منّا ومنكم».",
  "المبادرة إلى صيام ستة أيام من شوال؛ فمن صام رمضان ثم أتبعه ستًا من شوال كان كصيام الدهر.",
]

export function RamadanPage({ onBack, onNavigate }: RamadanPageProps) {
  const [now, setNow] = React.useState<Date>(() => new Date())
  const [state, setState] = React.useState<RamadanPrepState>(() => loadRamadanPrepState())
  const [remainingOnly, setRemainingOnly] = React.useState(false)
  const fasting = React.useRef<HTMLElement>(null)
  const history = React.useRef<HTMLElement>(null)
  const duas = React.useRef<HTMLElement>(null)
  const [toast, setToast] = React.useState<{ message: string; variant: ToastVariant } | null>(null)

  React.useEffect(() => {
    const sync = () => setState(loadRamadanPrepState())
    sync()
    const timer = window.setInterval(() => setNow(new Date()), 60_000)
    window.addEventListener(RAMADAN_EVENT, sync)
    window.addEventListener("storage", sync)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener(RAMADAN_EVENT, sync)
      window.removeEventListener("storage", sync)
    }
  }, [])

  const season = React.useMemo(() => getRamadanSeason(now), [now])
  const todayKey = getCairoDateKey(now)
  const completedToday = state.dailyTasks[todayKey] ?? []
  const totalTasks = RAMADAN_DAILY_TASKS.length
  const todayPct = Math.round((completedToday.length / totalTasks) * 100)
  const isFastingToday = Boolean(state.fastingDays[todayKey])
  const totalFastingDays = Object.keys(state.fastingDays).length
  const streak = React.useMemo(() => computePrepStreak(state, now), [state, now])

  // Last 7 days commitment overview
  const last7Days = React.useMemo(() => {
    const dayNames = ["أحد", "إثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"]
    const list: { key: string; label: string; count: number; fasted: boolean }[] = []
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(now.getTime())
      d.setDate(d.getDate() - offset)
      const key = getCairoDateKey(d)
      list.push({
        key,
        label: offset === 0 ? "اليوم" : dayNames[new Date(key).getUTCDay()],
        count: state.dailyTasks[key]?.length ?? 0,
        fasted: Boolean(state.fastingDays[key]),
      })
    }
    return list
  }, [state, now])

  const handleToggleTask = (taskId: string) => {
    const next = toggleDailyRamadanTask(state, taskId, todayKey)
    setState(next)
    saveRamadanPrepState(next)
    const countNow = next.dailyTasks[todayKey]?.length ?? 0
    if (countNow === totalTasks && completedToday.length < totalTasks) {
      setToast({ message: "ما شاء الله! أتممت جميع طاعات اليوم — تقبّل الله منك ✨", variant: "success" })
    }
  }

  const handleToggleFastingToday = () => {
    const next = toggleFastingDay(state, todayKey)
    setState(next)
    saveRamadanPrepState(next)
    const nowFasted = Boolean(next.fastingDays[todayKey])
    setToast({
      message: nowFasted
        ? "تقبّل الله صيامك! تم تسجيل صيام اليوم في رصيدك ✨"
        : "تم إلغاء تسجيل صيام اليوم",
      variant: nowFasted ? "success" : "info",
    })
  }

  const handleCopyDua = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setToast({ message: "تم نسخ الدعاء ✓", variant: "success" })
    } catch {
      setToast({ message: "تعذّر النسخ — تحقّق من إذن الحافظة", variant: "warning" })
    }
  }

  const visibleTasks = RAMADAN_DAILY_TASKS.filter(task => !remainingOnly || !completedToday.includes(task.id))
  const panel = "rounded-3xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-4 shadow-sm sm:p-6"
  const title = "flex items-center gap-2 text-xl font-extrabold leading-8"
  const accent = "text-[hsl(var(--primary))]"
  const amiri = { fontFamily: "var(--font-amiri), Amiri, serif" }
  const stats = [
    { label: "أيام متتالية", count: streak },
    { label: "إجمالي أيام الصيام", count: totalFastingDays },
  ]
  const shortcuts = [
    { label: "الصيام", icon: Sun, ref: fasting },
    { label: "الأسبوع", icon: CalendarHeart, ref: history },
    { label: "الأدعية", icon: HeartHandshake, ref: duas },
  ]
  const isRamadan = season.phase === "ramadan"
  const isEid = season.phase === "eid"

  const ringRadius = 34
  const ringCirc = 2 * Math.PI * ringRadius
  const ringOffset = ringCirc - (ringCirc * todayPct) / 100

  return (
    <div className={`${styles.page} -mx-2 max-w-4xl space-y-4 pb-10 text-[hsl(var(--foreground))] sm:mx-auto`}>
      <button type="button" onClick={onBack} className={`${accent} inline-flex min-h-11 items-center gap-2 rounded-xl px-2 font-bold hover:bg-[var(--tint)]`}>
        <ArrowRight size={20} aria-hidden="true" /> العودة للرئيسية
      </button>
      <section className="overflow-hidden rounded-3xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] shadow-sm">
        <RamadanSky season={season} />
        <nav aria-label="اختصارات رمضان" className="grid grid-cols-3 gap-1 p-2">
          {shortcuts.map(({ label, icon: Icon, ref }) => (
            <button type="button" key={label} className={`${accent} flex min-h-14 flex-wrap items-center justify-center gap-1.5 rounded-2xl bg-[hsl(var(--primary)/0.07)] px-1 py-2 text-[15px] font-bold hover:bg-[var(--tint)]`}
              onClick={() => ref.current?.scrollIntoView({ block: "start" })}>
              <Icon size={18} aria-hidden="true" />{label}
            </button>
          ))}
        </nav>
      </section>

      {/* EID SPECIAL SUNAN CARD (Shown during 1-3 Shawwal) */}
      {isEid && (
        <section className={panel}>
          <h2 className={title}>
            <Sparkles size={18} className="text-[hsl(var(--primary))]" aria-hidden="true" />
            <span>سنن عيد الفطر المبارك وما بعد رمضان</span>
          </h2>
          <ul className="mt-3 space-y-2.5 p-0 list-none">
            {EID_SUNAN.map((item, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 text-base leading-8"
              >
                <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[hsl(var(--primary))]" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={panel}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className={title}>طاعات اليوم</h2>
            <p aria-live="polite" className="mt-1 text-base leading-7 text-[hsl(var(--muted-foreground))]">
              أتممت {toArabicNumeral(completedToday.length)} من {toArabicNumeral(totalTasks)}
            </p>
          </div>
          {/* Circular Daily Completion Ring */}
          <div role="progressbar" aria-valuenow={todayPct} className="relative h-20 w-20 shrink-0" aria-label={`نسبة إنجاز طاعات اليوم ${todayPct}%`}>
            <svg width="80" height="80" viewBox="0 0 80 80" className="-rotate-90">
              <circle cx="40" cy="40" r={ringRadius} fill="none" stroke="hsl(var(--border))" strokeWidth="6" />
              <circle
                cx="40"
                cy="40"
                r={ringRadius}
                fill="none"
                stroke="hsl(var(--primary))"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringOffset}
                className="transition-all duration-500"
              />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-base font-black">
              {toArabicNumeral(todayPct)}٪
            </span>
          </div>
        </div>

        <div className="my-4 grid grid-cols-2 gap-1 rounded-2xl bg-[hsl(var(--muted))] p-1">
          {["الكل", "المتبقي"].map((label, i) => (
            <button type="button" key={label} aria-pressed={remainingOnly === Boolean(i)}
              onClick={() => setRemainingOnly(Boolean(i))}
              className="min-h-11 rounded-xl text-base font-bold aria-pressed:bg-[hsl(var(--card))] aria-pressed:text-[hsl(var(--primary))] aria-pressed:shadow-sm">
              {label} {i === 1 && `(${toArabicNumeral(totalTasks - completedToday.length)})`}
            </button>
          ))}
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {!visibleTasks.length && <p className={`${accent} col-span-full py-5 text-center font-bold`}>أتممت طاعات اليوم، تقبّل الله منك.</p>}
          {visibleTasks.map(task => {
            const checked = completedToday.includes(task.id)
            return (
              <div key={task.id} className={`flex flex-col rounded-2xl border p-3 transition sm:p-4 ${checked
                ? "border-[hsl(var(--primary)/0.45)] bg-[hsl(var(--primary)/0.07)]"
                : "border-[hsl(var(--border))] hover:border-[hsl(var(--primary)/0.6)]"}`}>
                <button type="button" aria-pressed={checked} onClick={() => handleToggleTask(task.id)} className="block w-full text-start">
                  <span className="flex items-center gap-2.5">
                    <span className={`grid size-7 shrink-0 place-items-center rounded-lg border-2 ${checked
                      ? "border-transparent bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))]"
                      : "border-[hsl(var(--primary)/0.45)] text-transparent"}`}>
                      <Check size={18} strokeWidth={3} aria-hidden="true" />
                    </span>
                    <strong className="text-[17px] font-extrabold leading-8">{task.title}</strong>
                  </span>
                  <span className="mt-2 block text-[15px] leading-7 text-[hsl(var(--muted-foreground))]">{task.subtitle}</span>
                  <span style={amiri} className={`${accent} mt-2 block text-xl leading-9`}>{task.virtue}</span>
                </button>
                {task.actionTab && task.actionLabel && (
                  <div className="mt-auto pt-3">
                    <button type="button" onClick={() => onNavigate(task.actionTab!)}
                      className={`${accent} inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--tint)] px-4 text-[15px] font-bold`}>
                      {task.actionLabel}<ChevronLeft size={17} aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </section>

      <section ref={fasting} className={`${panel} scroll-mt-20 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className={title}><Sun className={accent} aria-hidden="true" />{isRamadan ? "صيام رمضان" : "صيام التطوع"}</h2>
          {!(isEid && season.eidDay === 1) && (
            <button type="button" onClick={handleToggleFastingToday} aria-pressed={isFastingToday}
              className={`${accent} inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--tint)] px-4 font-bold aria-pressed:bg-[var(--action)] aria-pressed:text-white`}>
              <CheckCircle2 size={19} aria-hidden="true" />
              {isFastingToday ? "صائم اليوم بحمد الله" : "سجّل صيام اليوم"}
            </button>
          )}
        </div>
        {season.phase === "countdown" && (season.isSunnahFastingWeekday || season.isWhiteDay) && (
          <p className={`${accent} rounded-xl bg-[hsl(var(--primary)/0.08)] p-3 text-base font-bold leading-8`}>
            {season.isWhiteDay ? `اليوم (${season.hijriFormatted}) من الأيام البيض — يُستحب صيامه!`
              : "اليوم يوم سُنة صيام (الإثنين أو الخميس) — اغتنم الأجر إن استطعت!"}
          </p>
        )}
        <details open={!isRamadan && !isEid}>
          <summary className="cursor-pointer py-2 text-base font-bold">سنن الصيام قبل رمضان</summary>
          <div className="mt-2 grid gap-3 md:grid-cols-3">
            {FASTING_SUNAN.map(item => (
              <div key={item.title} className="rounded-2xl bg-[hsl(var(--primary)/0.06)] p-4">
                <span className={`${accent} text-sm font-bold`}>{item.badge}</span>
                <h3 className="my-1 text-base font-extrabold leading-7">{item.title}</h3>
                <p className="text-[15px] leading-7 text-[hsl(var(--muted-foreground))]">{item.desc}</p>
              </div>
            ))}
          </div>
        </details>
      </section>

      <section ref={history} className={`${panel} scroll-mt-20`}>
        <h2 className={title}><Flame size={21} className={accent} aria-hidden="true" />آخر ٧ أيام</h2>
        <p className="my-2 text-base leading-7">أحبّ الأعمال إلى الله أدومها وإن قلّ.</p>
        <div className="mb-5 grid grid-cols-2 gap-2">
          {stats.map(({ label, count }) => (
            <div key={label} className="rounded-2xl bg-[hsl(var(--primary)/0.07)] p-3">
              <span className="text-sm font-semibold">{label}</span>
              <strong className={`${accent} mt-1 block text-2xl`}>{toArabicNumeral(count)}</strong>
            </div>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-7">
          {last7Days.map(day => (
            <div key={day.key} className="flex items-center gap-2 sm:flex-col">
              <span className="w-14 text-[15px] font-bold sm:text-center">{day.label}</span>
              <div className="flex h-2.5 flex-1 items-end overflow-hidden rounded-full bg-[hsl(var(--muted))] sm:h-24 sm:w-5 sm:flex-none">
                <div className="h-full w-[var(--pct)] rounded-full bg-[hsl(var(--primary))] sm:h-[var(--pct)] sm:w-full"
                  style={{ "--pct": `${100 * day.count / totalTasks}%` } as React.CSSProperties} />
              </div>
              <strong>{toArabicNumeral(day.count)}</strong>
              <span className={`${accent} w-10 text-sm font-bold sm:text-center`}>{day.fasted ? "صيام" : ""}</span>
            </div>
          ))}
        </div>
      </section>

      <section ref={duas} className={`${panel} scroll-mt-20`}>
        <h2 className={title}><HeartHandshake size={22} className={accent} aria-hidden="true" />أدعية بلوغ رمضان والقبول</h2>
        <div className="mt-3 space-y-3">
          {RAMADAN_DUAS.map(dua => (
            <div key={dua} className="rounded-2xl bg-[hsl(var(--primary)/0.06)] p-4">
              <p className="text-[1.4rem] leading-[2]" style={amiri}>{dua}</p>
              <button type="button" onClick={() => void handleCopyDua(dua)}
                className={`${accent} mt-2 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[hsl(var(--card))] px-4 text-[15px] font-bold`}>
                <Copy size={16} aria-hidden="true" /> نسخ الدعاء
              </button>
              <button className={`${accent} mx-2 min-h-11 px-3 font-bold`} type="button" onClick={() => openShare({ title: "أدعية رمضان", text: dua })}>مشاركة</button>
            </div>
          ))}
        </div>
      </section>
      <section className={`${panel} space-y-4`}>
        <p className={`${accent} text-center text-2xl leading-loose`} style={amiri}>
          «مَن صامَ رَمَضانَ إيمانًا واحْتِسابًا غُفِرَ له ما تَقَدَّمَ مِن ذَنْبِهِ» <span className="text-lg">(متفق عليه)</span>
        </p>
        <p className="text-base leading-8 text-[hsl(var(--muted-foreground))]">
          {isEid
            ? "الحمد لله الذي بلّغنا رمضان وأعاننا على صيامه وقيامه. نحمد الله على تمام النعمة، ونثبت على الطاعات بعد رمضان بصيام الست من شوال والمداومة على الذكر والقرآن."
            : "شهر رمضان هو شهر الغفران والرحمة والعتق من النار؛ ومن توفيق الله للعبد أن يُقبل عليه بقلبٍ مستعدٍّ وعاداتِ طاعةٍ راسخة من الآن. قال أبو بكر البلخي: «شهر رجب شهر الزرع، وشهر شعبان شهر السقي، وشهر رمضان شهر حصاد الزرع»."}
        </p>
      </section>

      <FloatingToast
        message={toast?.message || ""}
        variant={toast?.variant || "info"}
        isVisible={toast !== null}
        onClose={() => setToast(null)}
      />
    </div>
  )
}
