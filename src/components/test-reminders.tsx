"use client"

import * as React from "react"
import { BellRing, BookOpen, ChevronLeft, Clock3, Moon, Sparkles, Sun, Volume2 } from "lucide-react"
import { reminderPermission, isAndroidTest } from "@/lib/android-test"
import { parseMinutes, openReminderSettings, previewSilentSalawat, reminderStatus, previewTakbir, exactAllowed, readExtras, saveExtras, syncNativeAlarms, type ExtraReminders } from "@/lib/test-reminders"
import { syncPushRemindersWithServer } from "@/lib/web-push"
import type { ToastVariant } from "@/components/floating-toast"

import { useLanguage } from "@/components/language-provider"

const presets = [20, 30, 60]

export function TestReminders({ notify, navigate, takbir, onSaved }: {
  onSaved?: () => void
  navigate?: (tab: string) => void
  takbir: boolean
  notify: (message: string, variant?: ToastVariant) => void
}) {
  const en = useLanguage().language === "en"
  const native = isAndroidTest()
  const preview = React.useRef<HTMLAudioElement | null>(null)
  const [listening, setListening] = React.useState(false)
  React.useEffect(() => () => {
    const clip = preview.current
    preview.current = null
    clip?.pause()
  }, [])

  function listen() {
    if (preview.current) {
      preview.current.pause()
      preview.current = null
      setListening(false)
      return
    }
    // Play from the tap on the media stream, independently of alarm permissions.
    const clip = new Audio("/salawat.mp3")
    preview.current = clip
    const finish = (failed: boolean) => {
      if (preview.current !== clip) return
      preview.current = null
      setListening(false)
      if (failed) notify("تعذّر تشغيل التسجيل. جرّب رفع صوت الوسائط وإعادة المحاولة.", "warning")
    }
    clip.onended = clip.onpause = () => finish(false)
    clip.onerror = () => finish(true)
    setListening(true)
    void clip.play().catch(() => finish(true))
  }
  const [extra, setExtra] = React.useState(readExtras)
  const [custom, setCustom] = React.useState(() => !presets.includes(extra.salawatMinutes))
  const [minutes, setMinutes] = React.useState(String(extra.salawatMinutes))
  const duration = parseMinutes(minutes)
  const [exact, setExact] = React.useState<boolean | null>(null)
  const [blocked, setBlocked] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [status, setStatus] = React.useState<Awaited<ReturnType<typeof reminderStatus>>>()
  const [saved, setSaved] = React.useState(true)

  React.useEffect(() => {
    const check = () => {
      void reminderPermission().then(value => setBlocked(value === "denied" || value === "unsupported"))
      if (native) void reminderStatus().then(setStatus).catch(() => setStatus(undefined))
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
      if (native) {
        await syncNativeAlarms()
        setStatus(await reminderStatus().catch(() => undefined))
      }
      else if (!(await syncPushRemindersWithServer()).synced) throw new Error("Offline")
      onSaved?.()
      setSaved(true)
      notify("تم حفظ إعدادات التذكير", "success")
    } catch {
      setSaved(false)
      notify("تعذرت المزامنة. قد تظل المواعيد السابقة سارية حتى إعادة المحاولة.", "warning")
    } finally { setBusy(false) }
  }

  async function testAlarm() {
    try {
      const current = await reminderStatus()
      setStatus(current)
      if (current?.alarmMuted) {
        notify("ارفع صوت المنبّهات في الهاتف ثم حاول مجددًا.", "warning")
        return
      }
      preview.current?.pause()
      await previewSilentSalawat()
    } catch {
      notify("تعذّر بدء التنبيه. راجع إذن الإشعارات وصوت المنبّهات.", "warning")
    }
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
        <span className="min-w-0 flex-1 text-base font-bold">{title}
          <span className="mt-1 block text-sm font-normal leading-5 text-muted-foreground">{subtitle}</span>
        </span>
        <span aria-hidden className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors ${active
          ? "justify-end bg-[var(--action)] dark:bg-[#d9bc77]" : "justify-start bg-slate-400 dark:bg-neutral-600"}`}>
          <span className={`size-5 rounded-full shadow-sm ${active ? "bg-white dark:bg-[#231a0c]" : "bg-white"}`} />
        </span>
      </button>
    )
  }

  return (
    <section>
      {!native && <p className="mb-3 rounded-xl bg-[var(--tint)] p-3 text-sm">{en ? "Web scheduling is unavailable." : "جدولة التذكيرات غير متاحة حاليًا على الويب."}</p>}
      <div>
        {blocked && <p className="mt-3 rounded-xl bg-amber-500/10 p-3 text-xs leading-5 text-amber-800 dark:text-amber-200">
          الإشعارات محظورة أو غير مدعومة. راجع إعدادات جهازك قبل الاعتماد على التذكيرات.
        </p>}
        <div className="grid gap-4">
          <div className="rounded-3xl border bg-card px-3 pb-3 shadow-sm sm:px-4">
            {row("salawat", "الصلاة على النبي ﷺ", native
              ? `التكرار بالدقائق · ${extra.salawatMinutes.toLocaleString("ar-EG")} · طوال اليوم`
              : "كل نصف ساعة، حتى في الليل", Sparkles)}
            {native && <div className="space-y-3 rounded-2xl bg-[var(--tint)] p-3 text-xs">
              <div role="group" aria-label={en ? "Reminder interval" : "تكرار الصلاة على النبي"} className="grid grid-cols-4 gap-1">
                {[...presets, null].map((value, i) => (
                  <button key={i} type="button" disabled={busy}
                    aria-pressed={value === null ? custom : !custom && extra.salawatMinutes === value}
                    className="min-h-11 rounded-xl border bg-card font-bold aria-pressed:border-transparent aria-pressed:bg-[#19476a] aria-pressed:text-white dark:aria-pressed:bg-[#ecd09a] dark:aria-pressed:text-[#21190b]"
                    onClick={() => {
                      setCustom(value === null)
                      setMinutes(String(value ?? extra.salawatMinutes))
                      if (value && value !== extra.salawatMinutes) void update({ ...extra, salawatMinutes: value })
                    }}>
                    {(en ? ["20 min", "30 min", "1 hour", "Custom"] : ["٢٠ دقيقة", "٣٠ دقيقة", "ساعة", "مخصّص"])[i]}
                  </button>
                ))}
              </div>
              {custom && <form onSubmit={e => {
                e.preventDefault()
                if (duration) void update({ ...extra, salawatMinutes: duration })
              }}>
                <div className="flex items-center gap-2">
                  <input type="text" dir="ltr" inputMode="numeric" aria-label="عدد الدقائق" aria-invalid={!duration}
                    className="min-h-11 w-16 flex-1 rounded-xl border border-border bg-card px-2 text-center text-base tabular-nums"
                    value={minutes} onChange={e => setMinutes(e.target.value)} />
                  <span>دقيقة</span>
                  <button disabled={busy || !duration || duration === extra.salawatMinutes} type="submit"
                    className="min-h-11 rounded-xl bg-[var(--action)] px-4 font-bold text-white disabled:opacity-50">حفظ المدة</button>
                </div>
                {!duration && <p className="mt-2 font-bold">أدخل عدد دقائق صحيحًا من ١ إلى ١٤٤٠.</p>}
              </form>}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
                <label className="flex min-h-11 items-center gap-2 text-sm font-bold">
                  <input type="checkbox" className="size-5 accent-[var(--action)]" disabled={busy} checked={extra.salawatVoice}
                    onChange={e => void update({ ...extra, salawatVoice: e.target.checked, salawatSilent: false })} />
                  تذكير صوتي
                </label>
                <button type="button" className="flex min-h-11 items-center gap-2 rounded-xl bg-card px-3 font-bold"
                  onClick={listen}><Volume2 size={16} />{listening ? "إيقاف التسجيل" : "سماع التسجيل"}</button>
              </div>
              <details className="group border-t pt-2">
                <summary className="cursor-pointer py-1" style={{fontSize:16}}>
                  {en ? "Sound and restart options" : "خيارات الصوت وإعادة التشغيل"}
                  <ChevronLeft size={16} className="group-open:-rotate-90" />
                </summary>
              <p className="text-muted-foreground">المعاينة تستخدم صوت الوسائط في الهاتف.</p>
              {extra.salawatVoice && <label className="flex min-h-11 items-center gap-2 font-bold">
                <input type="checkbox" className="size-5 shrink-0 accent-[var(--action)]" checked={extra.salawatSilent} disabled={busy}
                  onChange={e => void update({ ...extra, salawatSilent: e.target.checked })} />
                سماع الصلاة على النبي أثناء الصامت
              </label>}
              {extra.salawatVoice && extra.salawatSilent && <div className="space-y-2">
                <button type="button" onClick={testAlarm} disabled={busy}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-card text-sm font-bold">
                  <Volume2 size={16} />استمع إلى صوت المنبّه
                </button>
                <p className="leading-5">{status?.alarmMuted ? "صوت المنبّهات مغلق. ارفعه من إعدادات الهاتف." :
                  "يستخدم التذكير صوت المنبّهات حتى في الصامت. قد يمنع وضع عدم الإزعاج الصوت."}</p>
              </div>}
              <p className="leading-5 text-muted-foreground">تُحسب المدة من آخر تنبيه. قد يؤخّر أندرويد التذكيرات أثناء السكون، خصوصًا مع المدد القصيرة.</p>
              {extra.salawat && <div className="rounded-xl bg-card p-3 leading-5">
                <p className="font-bold">بعد إعادة تشغيل الهاتف</p>
                <p>{status?.restored ? "آخر استعادة للتذكير " + new Date(status.restored).toLocaleString("ar-EG", {
                  day: "numeric", month: "long", hour: "numeric", minute: "2-digit"
                }) : "لم تُسجّل استعادة بعد. إذا لم يعد التذكير تلقائيًا، راجع السماح بالتشغيل التلقائي وقيود البطارية للتطبيق."}</p>
                {status?.byRecovery && <p>استعادت مهمة أندرويد الاحتياطية التذكير بعد فتح القفل.</p>}
                {status?.restricted && <p className="font-bold text-amber-800 dark:text-amber-200">الهاتف يقيّد عمل طمأنينة في الخلفية. راجع إعدادات البطارية.</p>}
                <button type="button" className="mt-2 min-h-11 w-full rounded-xl bg-[var(--tint)] px-3 font-bold"
                  onClick={() => void openReminderSettings().catch(() => notify("افتح إعدادات التطبيق من الهاتف.", "info"))}>
                  فتح إعدادات التطبيق
                </button>
              </div>}
              </details>
            </div>}
          </div>
          <div className="rounded-3xl border bg-card px-3 pb-3 shadow-sm sm:px-4">
            {row("night", "قيام الليل", "يوميًا بتوقيت جهازك", Moon)}
            <label className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--tint)] px-3 py-1 text-xs font-bold">
              <span className="flex items-center gap-2"><Clock3 size={15} />موعد القيام</span>
              <input type="time" required dir="ltr" aria-label="موعد القيام" disabled={busy} value={extra.time}
                onChange={e => { if (e.target.validity.valid) void update({ ...extra, time: e.target.value }) }}
                className="min-h-11 max-w-full rounded-xl bg-transparent px-1 text-sm font-bold tabular-nums text-foreground dark:[color-scheme:dark]" />
            </label>
          </div>
          {native ? <div className="rounded-3xl border bg-card px-3 shadow-sm sm:px-4">
            {row("audible", "سماع التكبير أثناء الصامت", "بنفس تسجيل التكبير ومستوى صوت المنبّهات", Volume2)}
            {extra.audible && <div className="mb-3 rounded-2xl bg-[var(--tint)] p-3 text-xs leading-6">
              {!takbir && <p className="font-bold">فعّل تكبير الأذان في البطاقة التالية واختر الصلوات.</p>}
              <p>ارفع صوت المنبّهات. قد يمنع وضع عدم الإزعاج الصوت. يمكنك إيقاف التسجيل من الإشعار.</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {[false, true].map(fajr => <button type="button" key={String(fajr)}
                  aria-label={fajr ? "استمع إلى تكبير الفجر" : "استمع إلى التكبير أثناء الصامت"}
                  className="flex min-h-11 items-center justify-center gap-1 rounded-xl border border-border bg-card px-1 font-bold"
                  onClick={() => void previewTakbir(fajr).catch(() => notify("راجع صوت المنبّهات وإذن الإشعارات.", "warning"))}>
                  <Volume2 size={14} />{fajr ? "تكبير الفجر" : "استمع إلى التكبير"}
                </button>)}
              </div>
            </div>}
          </div> : row("webPrayer", "إشعارات الصلاة في الخلفية", "للصلوات الخمس بصوت النظام. تُرسل مواعيد ٣٠ يومًا إلى خادم طمأنينة دون إحداثيات، وتتجدد عند فتح التطبيق.", BellRing)}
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
