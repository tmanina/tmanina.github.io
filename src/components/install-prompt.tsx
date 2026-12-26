"use client"

import { isAndroidTest } from "@/lib/android-test"
import * as React from "react"
import { ArrowUpRight, Download, LoaderCircle, Smartphone, X } from "lucide-react"
import { TmaninaMark } from "@/components/tmanina-mark"

interface InstallEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

type InstallBrowser = Navigator & {
  standalone?: boolean
  install?: () => Promise<unknown>
  getInstalledRelatedApps?: () => Promise<Array<{ platform: string }>>
}

type Phase = "idle" | "confirm" | "installing" | "installed" | "manual" | "unknown" | "standalone"

export function useInstallation() {
  const [phase, setPhase] = React.useState<Phase>("idle")
  const [visible, setVisible] = React.useState(false)
  const [canLaunch, setCanLaunch] = React.useState(false)
  const [ios, setIos] = React.useState(false)
  const deferred = React.useRef<InstallEvent | null>(null)
  const accepted = React.useRef(false)
  const dismissed = React.useRef(false)

  React.useEffect(() => {
    const browser = navigator as InstallBrowser
    const display = window.matchMedia("(display-mode: standalone)")
    const apple = /iPhone|iPad|iPod/.test(browser.userAgent) ||
      (browser.platform === "MacIntel" && browser.maxTouchPoints > 1)
    const android = /Android/.test(browser.userAgent)
    const standalone = () => isAndroidTest() || display.matches || browser.standalone
    setIos(apple)
    setCanLaunch(typeof browser.install === "function")
    let active = true
    const offer = () => {
      if (!dismissed.current && !standalone()) setVisible(true)
    }
    const early = window as Window & { tmaninaInstall?: InstallEvent }
    const ready = (event: Event) => {
      delete early.tmaninaInstall
      event.preventDefault()
      if (standalone()) return
      deferred.current = event as InstallEvent
      accepted.current = false
      setPhase("idle")
      offer()
    }
    const installed = () => {
      deferred.current = null
      accepted.current = true
      if (standalone()) return
      // Android can fire appinstalled before its WebAPK is ready.
      setPhase(android ? "installing" : "installed")
      offer()
    }
    const check = async () => {
      if (standalone()) {
        setPhase("standalone")
        setVisible(false)
        return
      }
      try {
        const apps = await browser.getInstalledRelatedApps?.()
        if (!active || standalone()) return
        if (apps?.some(app => app.platform === "webapp")) {
          deferred.current = null
          setPhase("installed")
          if (!accepted.current) setVisible(false)
        }
      } catch { /* Detection is optional. Keep the browser install flow usable. */ }
    }
    window.addEventListener("beforeinstallprompt", ready)
    window.addEventListener("appinstalled", installed)
    window.addEventListener("focus", check)
    display.addEventListener?.("change", check)
    if (early.tmaninaInstall) ready(early.tmaninaInstall)
    else if (apple || android || browser.install) offer()
    void check()
    return () => {
      active = false
      window.removeEventListener("beforeinstallprompt", ready)
      window.removeEventListener("appinstalled", installed)
      window.removeEventListener("focus", check)
      display.removeEventListener?.("change", check)
    }
  }, [])

  React.useEffect(() => {
    if (phase !== "installing") return
    const browser = navigator as InstallBrowser
    let active = true
    const poll = browser.getInstalledRelatedApps && window.setInterval(async () => {
      try {
        const apps = await browser.getInstalledRelatedApps?.()
        if (active && apps?.some(app => app.platform === "webapp")) setPhase("installed")
      } catch { /* Wait for the browser or show the manual fallback. */ }
    }, 1500)
    const timeout = window.setTimeout(() => setPhase("unknown"), browser.getInstalledRelatedApps ? 18000 : 6000)
    return () => {
      active = false
      window.clearInterval(poll)
      window.clearTimeout(timeout)
    }
  }, [phase])

  function close() {
    dismissed.current = true
    setVisible(false)
  }

  async function action() {
    const browser = navigator as InstallBrowser
    if (phase === "installed" || phase === "unknown") {
      if (canLaunch && browser.install && phase === "installed") {
        try { await browser.install(); close() }
        catch { setCanLaunch(false) }
        return
      }
      // There is no universal way to force an installed PWA to launch.
      close()
      return
    }
    if (phase !== "idle") return
    const event = deferred.current
    deferred.current = null
    setPhase("confirm")
    try {
      if (event) {
        await event.prompt()
        const choice = await event.userChoice
        if (accepted.current) return
        if (choice.outcome === "dismissed") {
          setPhase("idle")
          close()
          return
        }
        accepted.current = true
        setPhase("installing")
      } else if (browser.install) {
        await browser.install()
        setPhase("installed")
      } else setPhase("manual")
    } catch (error) {
      if (accepted.current) return
      if (error instanceof DOMException && error.name === "AbortError") {
        setPhase("idle")
        close()
      } else setPhase("manual")
    }
  }

  return { phase, visible, ios, canLaunch, close, action, show: () => setVisible(true) }
}

export function InstallPrompt({ install }: { install: ReturnType<typeof useInstallation> }) {
  const dialog = React.useRef<HTMLDialogElement>(null)
  React.useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])
  const { phase, ios, close, action, canLaunch } = install
  const busy = phase === "confirm" || phase === "installing"
  const opening = phase === "installed" || phase === "unknown"
  const manual = phase === "manual"
  const title = phase === "installed" ? "تم تثبيت طمأنينة" : phase === "unknown" ? "تحقّق من شاشة هاتفك" :
    manual ? "أضف طمأنينة لشاشتك" : "طمأنينة"
  const description = phase === "confirm" ? "أكّد التثبيت في نافذة المتصفح." :
    phase === "installing" ? "جاري تثبيت التطبيق على جهازك…" :
    phase === "unknown" ? "قد يستغرق ظهور الأيقونة قليلًا. يمكنك متابعة التصفح الآن." :
    opening ? (canLaunch ? "التطبيق جاهز للاستخدام." : "افتح التطبيق من أيقونته على الشاشة الرئيسية، أو تابع هنا في المتصفح.") :
    manual ? ios ? "من قائمة المشاركة في Safari اختر «إضافة إلى الشاشة الرئيسية»، ثم «إضافة»." :
    "افتح قائمة المتصفح واختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»." :
    "ثبّت التطبيق للوصول إلى أذكارك ومواقيت الصلاة من الشاشة الرئيسية."
  return (
    <dialog ref={dialog} role="dialog" dir="rtl" aria-labelledby="install-title" onCancel={close}
      className="m-auto max-h-[90dvh] w-[min(90vw,380px)] max-w-none overflow-auto rounded-[28px] border border-border bg-card p-0 text-center text-foreground shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-sm">
      <div className="relative flex flex-col items-center px-6 pb-4 pt-7">
        <button aria-label="إغلاق" onClick={close} className="absolute end-2 top-2 grid focus-visible:outline-[var(--action)] h-11 w-11 place-items-center rounded-full text-muted-foreground"><X size={20} /></button>
        <div className="grid h-20 w-20 place-items-center rounded-[24px] bg-[var(--ink)] text-[var(--on-ink)] shadow-md">
          <TmaninaMark className="w-12" />
        </div>
        <h2 id="install-title" className="mb-1 mt-4 text-3xl font-bold" style={{ fontFamily: "var(--font-amiri),serif" }}>{title}</h2>
        <p aria-live="polite" className="mb-5 text-[15px] leading-7 text-muted-foreground">{description}</p>
        <button disabled={busy} onClick={manual ? close : action}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--ink)] px-3 py-3 font-bold text-[var(--on-ink)]">
          {busy ? <LoaderCircle className="motion-safe:animate-spin" size={20} /> : opening ? <ArrowUpRight size={20} /> : manual ? <Smartphone size={20} /> : <Download size={20} />}
          {phase === "confirm" ? "بانتظار التأكيد" : busy ? "جاري التثبيت…" : opening ? (canLaunch && phase === "installed" ? "فتح" : "فتح في المتصفح") : manual ? "فهمت" : "تثبيت"}
        </button>
        {!manual && (!opening || (canLaunch && phase === "installed")) && <button onClick={close} className="mt-1 min-h-11 text-sm font-semibold text-muted-foreground">المتابعة في المتصفح</button>}
      </div>
    </dialog>
  )
}
