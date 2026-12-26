"use client"

import * as React from "react"
import { BellRing, BookOpen, ChevronLeft, Clock3, Moon, Sparkles, Sun, Volume2 } from "lucide-react"
import { reminderPermission, isAndroidTest } from "@/lib/android-test"
import { previewTakbir, exactAllowed, readExtras, saveExtras, syncNativeAlarms, type ExtraReminders } from "@/lib/test-reminders"
import { syncPushRemindersWithServer } from "@/lib/web-push"
import type { ToastVariant } from "@/components/floating-toast"

export function TestReminders({ notify, navigate, takbir }: {
  navigate?: (tab: string) => void
  takbir: boolean
  notify: (message: string, variant?: ToastVariant) => void
}) {
  const native = isAndroidTest()
  const [extra, setExtra] = React.useState(readExtras)
  const [exact, setExact] = React.useState<boolean | null>(null)
  const [blocked, setBlocked] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [saved, setSaved] = React.useState(true)

  React.useEffect(() => {
    const check = () => {
      void reminderPermission().then(value => setBlocked(value === "denied" || value === "unsupported"))
      if (native) void exactAllowed().then(setExact).catch(() => setExact(null))
    }
    check()
    window.addEventListener("focus", check)
    return () => window.removeEventListener("focus", check)
  }, [native])

  async function update(next: ExtraReminders) {
    setBusy(true)
    try {
      const enabling = (next.audible && !extra.audible) || (next.night && !extra.night)
        || (next.salawat && !extra.salawat) || (next.webPrayer && !extra.webPrayer)
      if (enabling) {
        const allowed = await reminderPermission(true) === "granted"
        setBlocked(!allowed)
        if (!allowed) {
          notify("لم يتم التفعيل. اسمح بالإشعارات من إعدادات الجهاز أولًا.", "warning")
          return
        }
      }
      saveExtras(next)
      setExtra(next)
      if (native) await syncNativeAlarms()
      else if (!(await syncPushRemindersWithServer()).synced) throw new Error("Offline")
      setSaved(true)
      notify("تم حفظ إعدادات التذكير", "success")
    } catch {
      setSaved(false)
      notify("تعذرت المزامنة. قد تظل المواعيد السابقة سارية حتى إعادة المحاولة.", "warning")
    } finally { setBusy(false) }
  }

  async function precision() {
    try {
      const granted = await exactAllowed(true)
      setExact(granted)
      await Promise.all([syncNativeAlarms(), syncPushRemindersWithServer()])
      notify(granted ? "تم السماح بدقة المواعيد" : "قد تتأخر التنبيهات حسب إعدادات الجهاز", "info")
    } catch { notify("راجع إذن المنبهات والتذكيرات في إعدادات الجهاز.", "warning") }
  }

  function row(key: "audible" | "night" | "salawat" | "webPrayer", title: string, subtitle: string, Icon: typeof BellRing) {
    const active = extra[key] && !blocked
    return (
      <button type="button" role="switch" aria-checked={extra[key]} aria-label={title}
        disabled={busy}
        onClick={() => void update({ ...extra, [key]: !extra[key] })}
        className="flex w-full items-center gap-2.5 py-3 text-start disabled:opacity-70">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--tint)] text-[hsl(var(--primary))]">
          <Icon size={18} aria-hidden />
        </span>
        <span className="min-w-0 flex-1 text-sm font-bold">{title}
          <span className="mt-1 block text-xs font-normal leading-5 text-muted-foreground">{subtitle}</span>
        </span>
        <span aria-hidden className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors ${active
          ? "justify-end bg-[var(--action)] dark:bg-[#d9bc77]" : "justify-start bg-slate-400 dark:bg-neutral-600"}`}>
          <span className={`size-5 rounded-full shadow-sm ${active ? "bg-white dark:bg-[#231a0c]" : "bg-white"}`} />
        </span>
      </button>
    )
  }

  return (
    <section className="overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
      <div className="flex items-center gap-3 bg-gradient-to-l from-[#244964] to-[#416f91] px-4 py-4 text-white dark:from-[#392e19] dark:to-[#18150e]">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl border border-white/20 bg-white/10 text-[var(--ornament)]">
          <BellRing size={22} aria-hidden />
        </span>
        <div>
          <h3 className="text-lg font-extrabold">تذكيرات اليوم</h3>
          <p className="mt-0.5 text-xs text-white/85">{native ? "على جهازك · تعمل دون إنترنت" : "إشعارات الويب · تحتاج إلى الإنترنت"}</p>
        </div>
      </div>
      <div className="px-4 pb-4 sm:px-5">
        {blocked && <p className="mt-3 rounded-xl bg-amber-500/10 p-3 text-xs leading-5 text-amber-800 dark:text-amber-200">
          الإشعارات محظورة أو غير مدعومة. راجع إعدادات جهازك قبل الاعتماد على التذكيرات.
        </p>}
        <div className="divide-y divide-border">
          {row("salawat", "الصلاة على النبي ﷺ", "كل نصف ساعة، حتى في الليل", Sparkles)}
          <div className="pb-3">
            {row("night", "قيام الليل", "يوميًا بتوقيت جهازك", Moon)}
            <label className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--tint)] px-3 py-1 text-xs font-bold">
              <span className="flex items-center gap-2"><Clock3 size={15} />موعد القيام</span>
              <input type="time" required dir="ltr" aria-label="موعد القيام" disabled={busy} value={extra.time}
                onChange={e => { if (e.target.validity.valid) void update({ ...extra, time: e.target.value }) }}
                className="min-h-11 max-w-full rounded-xl bg-transparent px-1 text-sm font-bold tabular-nums" />
            </label>
          </div>
          {native ? <div>
            {row("audible", "سماع التكبير أثناء الصامت", "بنفس تسجيل التكبير ومستوى صوت المنبّهات", Volume2)}
            {extra.audible && <div className="mb-3 rounded-2xl bg-[var(--tint)] p-3 text-xs leading-6">
              {!takbir && <p className="font-bold">فعّل تكبير الأذان في البطاقة التالية واختر الصلوات.</p>}
              <p>ارفع صوت المنبّهات. قد يمنع وضع عدم الإزعاج الصوت. يمكنك إيقاف التسجيل من الإشعار.</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {[false, true].map(fajr => <button type="button" key={String(fajr)}
                  aria-label={fajr ? "تجربة تكبير الفجر" : "تجربة التكبير أثناء الصامت"}
                  className="flex min-h-11 items-center justify-center gap-1 rounded-xl border border-border bg-card px-1 font-bold"
                  onClick={() => void previewTakbir(fajr).catch(() => notify("راجع صوت المنبّهات وإذن الإشعارات.", "warning"))}>
                  <Volume2 size={14} />{fajr ? "تكبير الفجر" : "تجربة التكبير"}
                </button>)}
              </div>
            </div>}
          </div> : row("webPrayer", "إشعارات الصلاة في الخلفية", "للصلوات الخمس بصوت النظام. تُرسل مواعيد ٣٠ يومًا إلى خادم TEST دون إحداثيات، وتتجدد عند فتح التطبيق.", BellRing)}
        </div>
        {native && exact === false && <button type="button" className="mb-2 min-h-11 w-full rounded-xl border border-border px-2 text-xs font-bold" onClick={() => void precision()}>السماح بدقة المواعيد (اختياري)</button>}
        {!saved && <button type="button" disabled={busy} className="min-h-11 font-bold" onClick={() => void update(extra)}>إعادة المزامنة</button>}
        {navigate && <div className="grid gap-2 border-t border-border pt-3 sm:grid-cols-2">
          {([["reminders", "تذكير الأذكار", Sun], ["khatma", "تذكير الورد القرآني", BookOpen]] as const).map(([tab, title, Icon]) =>
            <button type="button" key={tab} onClick={() => navigate(tab)}
              className="flex min-h-11 items-center gap-2 rounded-xl bg-[var(--tint)] px-3 text-sm font-bold">
              <Icon size={16} />{title}<ChevronLeft size={16} className="ms-auto" />
            </button>)}
        </div>}
        <p className="mt-3 text-xs leading-5 text-muted-foreground">
          {native ? "قد تتأخر المواعيد مع توفير البطارية." : "لسماع التسجيل أبقِ الصفحة مفتوحة."} فعّل كل تذكير في نسخة واحدة لتجنّب التكرار.
        </p>
      </div>
    </section>
  )
}
