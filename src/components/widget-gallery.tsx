"use client"

import * as React from "react"
import { ArrowRight, Bell, BookOpen, Clock, Moon, Plus, Sun } from "lucide-react"
import { useTheme } from "@/components/theme-provider"
import { FloatingToast } from "@/components/floating-toast"
import { reminderPermission } from "@/lib/android-test"
import { homeWidgets, type WidgetState } from "@/lib/home-widgets"

const themes = ["مثل التطبيق", "فاتح", "داكن"]
const types = ["الصلاة", "الأذكار", "الختمة"]
const manual = "اضغط مطولًا على مساحة فارغة في الشاشة الرئيسية، ثم اختر الأدوات وابحث عن طمأنينة."

export function WidgetGallery({ back }: { back: () => void }) {
  const [data, setData] = React.useState<WidgetState>()
  const [kind, select] = React.useState(0)
  const [hint, setHint] = React.useState("")
  const [message, setMessage] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [failed, setFailed] = React.useState(false)
  const { theme } = useTheme()
  const plugin = homeWidgets()
  React.useEffect(() => {
    const read = () => {
      if (!document.hidden) void plugin?.configure({}).then(setData).catch(() => setFailed(true))
    }
    read()
    document.addEventListener("visibilitychange", read)
    return () => document.removeEventListener("visibilitychange", read)
  }, [plugin])

  const [now, setNow] = React.useState(Date.now)
  React.useEffect(() => {
    if (kind !== 0 || !data?.at) return
    const timer = window.setInterval(() => {
      const current = Date.now()
      setNow(current)
      if (current >= data.at) {
        window.clearInterval(timer)
        void plugin?.configure({}).then(setData).catch(() => setFailed(true))
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [data?.at, kind, plugin])

  if (!plugin || failed) return <button onClick={back}>تعذّر فتح الويدجت · رجوع</button>
  if (!data) return <p role="status">جارٍ تحميل الأدوات…</p>
  const style = data.styles[kind]
  const dark = style.color === 0 ? theme === "dark" : style.color === 2
  const accent = dark ? "#e3c990" : "#345f89"
  const background = dark ? "linear-gradient(to right,#161616,#292929)" : "linear-gradient(to right,#fff,#dcecfb)"
  const seconds = Math.max(0, Math.ceil((data.at - now) / 1000))
  const enabled = data.enabled && data.available
  const change = async (options: Parameters<typeof plugin.configure>[0]) => {
    setBusy(true)
    try {
      if (options.enabled && await reminderPermission(true) !== "granted") {
        setMessage("اسمح بإشعارات طمأنينة من إعدادات الهاتف")
        return
      }
      const updated = await plugin.configure(options)
      setData(updated)
      if (options.enabled && !updated.available) setMessage("فعّل قناة الصلاة القادمة في إعدادات إشعارات طمأنينة")
      if (options.pin) setHint(updated.requested ? "أكّد الإضافة من نافذة الهاتف." : manual)
    } catch {
      setMessage(options.pin ? manual : "تعذّر حفظ الاختيار، حاول مرة أخرى")
    } finally {
      setBusy(false)
    }
  }
  const segment = "flex min-h-11 flex-1 items-center justify-center gap-1 rounded-xl px-1 text-sm font-bold aria-pressed:bg-[hsl(var(--card))] aria-pressed:text-[hsl(var(--foreground))] aria-pressed:shadow-sm"
  return <section className="mx-auto max-w-lg space-y-4 pb-28" dir="rtl">
    <div className="flex items-center gap-3">
      <button className="rounded-2xl border bg-card p-3" aria-label="رجوع" onClick={back}><ArrowRight size={19}/></button>
      <h1 className="text-2xl font-bold">الويدجت</h1>
    </div>
    <div className="flex items-center gap-3 rounded-3xl border bg-card p-4 shadow-sm">
      <Bell className="shrink-0 text-[hsl(var(--primary))]" size={21}/>
      <div className="flex-1">
        <h2 className="font-bold">الصلاة في شريط الإشعارات</h2>
        <p className="mt-1 text-sm text-[hsl(var(--muted-foreground))]">عدّ تنازلي صامت للصلاة القادمة</p>
      </div>
      <button role="switch" aria-label="إشعار الصلاة القادمة" aria-checked={enabled} disabled={busy}
        className={`w-12 shrink-0 rounded-full p-1 ${enabled ? "bg-[hsl(var(--primary))]" : "bg-slate-500"}`}
        onClick={() => change({ enabled: !enabled })}>
        <span className={`block size-5 rounded-full bg-background shadow ${enabled ? "ms-auto" : ""}`}/>
      </button>
    </div>
    <div className="space-y-4 rounded-3xl border bg-card p-4 shadow-sm">
      <h2 className="text-lg font-bold">أدوات الشاشة الرئيسية</h2>
      <div className="flex rounded-2xl bg-[hsl(var(--muted))] p-1 text-[hsl(var(--muted-foreground))]">
        {types.map((name, i) => <button key={name} className={segment} aria-pressed={kind === i}
          onClick={() => { select(i); setHint("") }}>{name}</button>)}
      </div>
      <div className="flex min-h-32 flex-col justify-center gap-3 border border-[#869cb355] p-5 shadow-md"
        style={{ background, color: dark ? "#f7f6f3" : "#233549", borderRadius: style.shape ? 10 : 26 }}>
        {kind === 0 && <>
          <div className="flex items-center justify-between font-bold" style={{color: accent}}>
            الصلاة القادمة
            <span dir="ltr" className="flex items-center gap-1 rounded-2xl bg-[#869cb323] px-2 py-1 font-mono">
              <Clock size={15}/>
              {data.at ? [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(n => String(n).padStart(2, "0")).join(":") : "—"}
            </span>
          </div>
          <div className="text-xl font-bold">{data.prayer ? data.prayer + "  ·  " + data.time : "افتح المواقيت للتحديث"}</div>
        </>}
        {kind === 1 && <>
          <strong style={{color: accent}}>ورد الأذكار</strong>
          <div className="flex gap-2 font-bold">{["الصباح", "المساء"].map((label, i) =>
            <span key={label} className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#869cb323] py-3">
              {i ? <Moon size={17}/> : <Sun size={17}/>} {label}
            </span>)}</div>
        </>}
        {kind === 2 && <>
          <strong className="flex items-center gap-2" style={{color: accent}}><BookOpen size={18}/> ختمتي · {Math.floor(data.pages * 100 / 604)}٪</strong>
          <span className="text-xl font-bold">{data.pages === 604 ? "أتممت الختمة" : data.pages + " من 604 صفحة"}</span>
          <div className="h-1.5 rounded-full bg-[#869cb342]"><div className="h-full rounded-full" style={{ background: accent, width: data.pages * 100 / 604 + "%" }}/></div>
        </>}
      </div>
      <div>
        <h3 className="mb-2 font-bold">المظهر</h3>
        <div className="flex rounded-2xl bg-[hsl(var(--muted))] p-1 text-[hsl(var(--muted-foreground))]">
          {themes.map((name, i) => <button key={name} disabled={busy} className={segment}
            aria-pressed={style.color === i} onClick={() => change({ kind, ...style, color: i })}>{name}</button>)}
        </div>
      </div>
      <div>
        <h3 className="mb-2 font-bold">شكل البطاقة</h3>
      <div className="flex rounded-2xl bg-[hsl(var(--muted))] p-1 text-[hsl(var(--muted-foreground))]">
        {["حواف دائرية", "حواف مربّعة"].map((label, i) => <button key={label} disabled={busy} className={segment}
          aria-pressed={style.shape === i} onClick={() => change({ kind, ...style, shape: i })}>{label}</button>)}
      </div>
      </div>
      <p className="text-sm text-[hsl(var(--muted-foreground))]">يتغيّر شكل كل أدوات {types[kind]} المضافة تلقائيًا.</p>
      <button disabled={busy} onClick={() => change({ kind, ...style, pin: true })}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[hsl(var(--primary))] px-2 font-bold text-[hsl(var(--primary-foreground))]">
        <Plus size={19}/> إضافة للشاشة الرئيسية
      </button>
      {hint && <p role="status" className="text-sm">{hint}</p>}
      <details className="text-sm text-[hsl(var(--muted-foreground))]"><summary>الإضافة يدويًا</summary><p className="pt-2">{manual}</p></details>
    </div>
    <FloatingToast message={message} isVisible={!!message} onClose={() => setMessage("")} />
  </section>
}
