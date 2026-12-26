"use client"

import * as React from "react"
import { BellRing, Moon, Sparkles } from "lucide-react"
import { reminderPermission, isAndroidTest } from "@/lib/android-test"
import { previewTakbir, exactAllowed, readExtras, saveExtras, syncNativeAlarms, type ExtraReminders } from "@/lib/test-reminders"
import { syncPushRemindersWithServer } from "@/lib/web-push"
import type { ToastVariant } from "@/components/floating-toast"

export function TestReminders({ notify }: {
  notify: (message: string, variant?: ToastVariant) => void
}) {
  const native = isAndroidTest()
  const [extra, setExtra] = React.useState(readExtras)
  const [exact, setExact] = React.useState<boolean | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [saved, setSaved] = React.useState(true)

  React.useEffect(() => {
    if (!native) return
    const check = () => { void exactAllowed().then(setExact).catch(() => setExact(null)) }
    check()
    window.addEventListener("focus", check)
    return () => window.removeEventListener("focus", check)
  }, [native])

  async function update(next: ExtraReminders) {
    setBusy(true)
    try {
      if (((next.audible && !extra.audible) || (next.night && !extra.night) || (next.salawat && !extra.salawat) || (next.webPrayer && !extra.webPrayer))
          && await reminderPermission(true) !== "granted") {
        notify("لم يتم التفعيل. اسمح بالإشعارات من إعدادات الجهاز أولًا.", "warning")
        return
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
    return (
      <button type="button" role="switch" aria-checked={extra[key]} aria-label={title}
        disabled={busy}
        onClick={() => void update({ ...extra, [key]: !extra[key] })}
        className="flex min-h-14 w-full items-center gap-3 py-2 text-start disabled:opacity-60">
        <Icon className="size-5 shrink-0 text-primary" />
        <span className="flex-1 text-sm font-bold">{title}
          <span className="mt-1 block text-xs font-normal text-muted-foreground">{subtitle}</span>
        </span>
        <span className={`rounded-full border px-3 py-1 text-xs font-bold ${extra[key] ? "bg-[var(--action)] text-white dark:text-black" : "border-border"}`}>
          {extra[key] ? "مفعّل" : "متوقف"}
        </span>
      </button>
    )
  }
  return (
    <section className="rounded-3xl border border-border bg-card p-4">
      <h3 className="font-bold">تذكيرات اليوم</h3>
      {row("salawat", "الصلاة على النبي ﷺ", "كل نصف ساعة طوال اليوم، حتى ليلًا", Sparkles)}
      {row("night", "قيام الليل", "كل ليلة بتوقيت جهازك", Moon)}
      <label className="flex items-center justify-between gap-2 text-sm">موعد القيام
        <input type="time" required dir="ltr" aria-label="موعد القيام" disabled={busy} value={extra.time}
          onChange={e => { if (e.target.validity.valid) void update({ ...extra, time: e.target.value }) }}
          className="min-h-11 rounded-xl border border-border bg-background px-3" />
      </label>
      {!native && row("webPrayer", "إشعارات الصلاة في الخلفية", "إشعار للصلوات الخمس مستقل عن الصوت. تُرسل مواعيد ٣٠ يومًا إلى خادم TEST دون إحداثيات، وتتجدد عند فتح التطبيق.", BellRing)}
      <p className="mt-3 rounded-xl bg-[var(--tint)] p-3 text-xs leading-6">
        {native ? "التذكيرات محلية وتعمل دون إنترنت. يتحكم الهاتف في صوت الإشعارات وقد يتأخر التنبيه مع توفير البطارية."
          : "إشعارات الخلفية عبر الإنترنت بصوت النظام. لسماع التكبير المسجّل أبقِ الصفحة مفتوحة. فعّل التذكير في نسخة واحدة لتجنب التكرار."}
      </p>
      {native && <>
        {row("audible", "سماع التكبير أثناء الصامت", "للصلوات المفعّلة بالأسفل فقط. يُشغّل تسجيل التكبير بمستوى صوت المنبّهات، دون تغيير إعدادات الهاتف.", BellRing)}
        {extra.audible && <div className="space-y-1 text-xs leading-6">
          <p>ارفع مستوى صوت المنبّهات واسمح بدقة المواعيد. قد يمنع وضع عدم الإزعاج الصوت. أوقف التشغيل من الإشعار.</p>
          {[false, true].map(fajr => <button type="button" key={String(fajr)} className="min-h-11 rounded-xl bg-[var(--tint)] px-3 font-bold me-2"
            onClick={() => void previewTakbir(fajr).catch(() => notify("راجع صوت المنبّهات وإذن الإشعارات.", "warning"))}>
            {fajr ? "تجربة تكبير الفجر" : "تجربة التكبير أثناء الصامت"}
          </button>)}
        </div>}
      </>}
      {native && exact === false && <button type="button" className="mt-2 min-h-11 text-sm font-bold text-primary" onClick={() => void precision()}>السماح بدقة المواعيد (اختياري)</button>}
      {!saved && <button type="button" disabled={busy} className="min-h-11 font-bold" onClick={() => void update(extra)}>إعادة المزامنة</button>}
      <a href="/?view=khatma" className="mt-2 flex min-h-11 items-center text-sm font-bold text-primary">ضبط تذكير الورد القرآني من الختمة</a>
    </section>
  )
}
