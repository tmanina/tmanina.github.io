"use client"

import { useRef, useEffect, useMemo, useState } from "react"
import {
  ArrowLeftRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  MoonStar,
  X,
  ChevronDown,
  MapPin,
  Info,
  Sunrise,
  Sun,
  Sunset,
  Moon,
  CloudSun,
  SunDim,
} from "lucide-react"
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { FloatingToast } from "@/components/floating-toast"
import { selectedPrayerCity } from "@/lib/test-reminders"
import { egyptCities, type City } from "@/lib/egypt-prayer-cities"
import {
  clock,
  egyptToday,
  events,
  label,
  month,
  parts,
  prayers,
  row,
  weekday,
  weekdays,
} from "./calendar/dates"
import { Occasions, Converter, Timetable } from "./calendar/panels"
import s from "./calendar/calendar.module.css"
import { useCalendarSource } from "./calendar/source"
import { referenceUrl } from "./calendar/dates"

const tabs = [
  ["التقويم", CalendarDays],
  ["المناسبات", MoonStar],
  ["مواقيت", Clock3],
  ["تحويل", ArrowLeftRight],
] as const
const icons = [SunDim, Sunrise, Sun, CloudSun, Sunset, Moon]

export function IslamicCalendar({ close, mode }: { close?: () => void; mode?:"events"|"graph"|null }) {
  const scroller = useRef<HTMLElement>(null)
  const [today, setToday] = useState(egyptToday)
  const [active, setActive] = useState(today)
  const [hijri, setHijri] = useState(true)
  const [tab, setTab] = useState(mode==="graph"?2:mode==="events"?1:0)
  const [detail, setDetail] = useState<number>()
  const [city, setCity] = useState<City>("cairo")
  const [toast, notify] = useState("")
  useEffect(() => {
    setCity(selectedPrayerCity())
    const timer = setInterval(() => setToday(egyptToday()), 60000)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0
  }, [tab])
  const period = useMemo(() => month(active, hijri), [active, hijri])
  const year = parts(period.first).y
  const currentYear = parts(today).y
  const all = useMemo(
    () => events(currentYear).filter((e) => e.n >= today && e.n < today + 355),
    [today, currentYear],
  )
  const visible = useMemo(
    () => events(year).filter((e) => e.n >= period.first && e.n <= period.last),
    [year, period],
  )
  const upcoming = visible.filter((e) => e.n >= today)
  const next = upcoming[0] || all[0]
  const offset = (new Date(period.first * 86400000).getUTCDay() + 1) % 7
  const days = Array.from(
    { length: Math.ceil((offset + period.days.length) / 7) * 7 },
    (_, i) => period.first - offset + i,
  )
  const source = useCalendarSource(period.first, period.last, city)
  const details = detail === undefined ? null : source.apply(row(detail, city))
  const attribution = (
    <a
      className={s.source}
      href="https://aladhan.com/calculation-methods"
      target="_blank"
      rel="noopener noreferrer"
    >
      {source.description} ↗
    </a>
  )
  const change = (n: number) => {
    setActive(n)
    setDetail(undefined)
  }
  const show = (n: number) => {
    change(n)
    setDetail(n)
  }
  const back = () => {
    change(today)
    setTab(0)
  }
  const related = detail === undefined ? [] : events(parts(detail).y).filter((e) => e.n === detail)
  return (
    <div className={s.frame}>
      <section ref={scroller} dir="rtl" className={s.root} aria-label="التقويم والمواقيت">
        <div className={s.tabs}>
          {tabs.map(([name, Icon], i) => (
            <button key={i} aria-pressed={tab === i} onClick={() => setTab(i)}>
              <Icon size={17} />
              {name}
            </button>
          ))}
          <button aria-label="إغلاق التقويم" onClick={close}>
            <X size={19} />
          </button>
        </div>
        {(tab === 0 || tab === 2) && (
          <>
            <div className={s.hero}>
              <div className={s.month}>
                <button aria-label="الشهر السابق" onClick={() => change(period.first - 1)}>
                  <ChevronRight />
                </button>
                <div>
                  <h2>{period.title}</h2>
                  <p>{period.subtitle}</p>
                </div>
                <button aria-label="الشهر التالي" onClick={() => change(period.last + 1)}>
                  <ChevronLeft />
                </button>
              </div>
              <div className={s.tools}>
                <button onClick={() => setHijri(!hijri)}>
                  <ArrowLeftRight size={14} />
                  {hijri ? "عرض الميلادي" : "عرض الهجري"}
                </button>
                <button onClick={() => change(today)}>
                  <CalendarDays size={14} />
                  اليوم
                </button>
              </div>
            </div>
            {tab === 0 ? (
              <>
                <p className={s.hint}>
                  <Info size={15} />
                  اضغط على أي يوم لعرض مواقيت الصلاة
                </p>
                <div className={s.grid}>
                  {[6, 0, 1, 2, 3, 4, 5].map((i) => (
                    <span key={i} title={weekdays[i]}>
                      {["أحد", "اثن", "ثلا", "أرب", "خمي", "جمعة", "سبت"][i]}
                    </span>
                  ))}
                  {days.map((n) => (
                    <button
                      key={n}
                      data-out={n < period.first || n > period.last}
                      data-friday={weekday(n) === "الجمعة"}
                      aria-current={n === today ? "date" : undefined}
                      aria-label={weekday(n) + " " + label(n) + "، " + label(n, false)}
                      onClick={() => show(n)}
                    >
                      <b>{parts(n, hijri).d}</b>
                      <small>{parts(n, !hijri).d}</small>
                      {visible.some((e) => e.n === n) && <i />}
                    </button>
                  ))}
                </div>
                <div className={s.key}>
                  <span>
                    <i />
                    {hijri ? "هجري" : "ميلادي"}
                  </span>
                  <span>{hijri ? "ميلادي" : "هجري"}</span>
                  <span>مناسبة</span>
                </div>
                <div className={s.feature}>
                  <div className={s.line}>
                    <strong>
                      <MoonStar size={18} />
                      {upcoming.length
                        ? "مناسبات الشهر القادمة (" + upcoming.length + ")"
                        : "المناسبة القادمة"}
                    </strong>
                    <button onClick={() => setTab(1)}>
                      الكل
                      <ChevronLeft size={16} />
                    </button>
                  </div>
                  {next && (
                    <button className={s.next} onClick={() => show(next.n)}>
                      <span>
                        <b>{next.title}</b>
                        <small>
                          {weekday(next.n)}، {label(next.n, false)}
                        </small>
                      </span>
                      <ChevronLeft size={19} />
                    </button>
                  )}
                </div>
                <button className={s.primary} onClick={() => setTab(2)}>
                  <Clock3 size={18} />
                  مواقيت الشهر
                  <ChevronLeft size={16} />
                </button>
                <p className={s.note}>
                  التاريخ الهجري حسب تقويم أم القرى، وقد يختلف حسب رؤية الهلال. {attribution}
                </p>
              </>
            ) : (
              <>
                <div className={s.line}>
                  <label className={s.city}>
                    <MapPin size={17} />
                    <select
                      aria-label="مدينة المواقيت"
                      value={city}
                      onChange={(e) => setCity(e.target.value as City)}
                    >
                      {Object.entries(egyptCities).map(([key, v]) => (
                        <option key={key} value={key}>
                          {v.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={14} />
                  </label>
                  <small>مصر · الحساب المصري</small>
                </div>
                {attribution}
                <Timetable initialGraph={mode==="graph"}
                  rows={period.days.map((n) => source.apply(row(n, city)))}
                  remote={source.remote}
                  period={period}
                  city={city}
                  today={today}
                  show={show}
                  notify={notify}
                />
              </>
            )}
          </>
        )}
        {tab === 1 && <Occasions all={all} today={today} show={show} notify={notify} />}
        {tab === 3 && attribution}
        {tab === 3 && (
          <Converter
            active={active}
            setActive={change}
            show={show}
            calendar={() => setTab(0)}
            back={back}
          />
        )}
        <Dialog
          open={!!details}
          onOpenChange={(v) => {
            if (!v) setDetail(undefined)
          }}
        >
          {details && (
            <DialogContent
              dir="rtl"
              className="max-h-[82dvh] w-[calc(100%-24px)] max-w-md gap-3 overflow-auto rounded-3xl p-4 pt-11"
            >
              <DialogTitle className="text-center text-xl">
                {weekday(details.n)} · {label(details.n)}
              </DialogTitle>
              <DialogDescription className="text-center">
                {label(details.n, false)} · {egyptCities[city].name}، مصر
              </DialogDescription>
              {attribution}
              {related.map((e) => (
                <div key={e.title} className="rounded-xl bg-[var(--tint)] p-3 text-sm leading-6">
                  <b>{e.title}</b>
                  <p>{e.info}</p>
                  <a
                    className={s.source}
                    href={referenceUrl(e.reference)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    دار الإفتاء المصرية ↗
                  </a>
                </div>
              ))}
              <div className="grid grid-cols-2 gap-2">
                {prayers.map((v, i) => {
                  const Icon = icons[i]
                  return (
                    <div key={v} className="rounded-xl bg-[var(--tint)] p-3 text-center">
                      <div className="flex items-center justify-center gap-2 text-sm">
                        <Icon size={17} />
                        {v}
                      </div>
                      <b className="text-lg">{clock(details.times[i])}</b>
                    </div>
                  )
                })}
              </div>
              <button
                className={s.primary}
                onClick={() => {
                  setTab(2)
                  setDetail(undefined)
                }}
              >
                جدول الشهر
                <ChevronLeft size={16} />
              </button>
            </DialogContent>
          )}
        </Dialog>
        <FloatingToast key={toast} isVisible={!!toast} message={toast} onClose={() => notify("")} />
      </section>
    </div>
  )
}
export default IslamicCalendar
