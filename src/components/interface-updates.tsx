"use client"

import { useLanguage } from "@/components/language-provider"
import * as React from "react"
import * as Dialog from "@radix-ui/react-dialog"
import ed from "./library-edition.module.css"
import s from "./interface-updates.module.css"
import { TmaninaMark } from "@/components/tmanina-mark"
import {
  Download,
  RefreshCw,
  ChevronLeft,
  Check,
  CircleAlert,
  X,
  Smartphone,
  Clock,
  ExternalLink,
} from "lucide-react"
import { FloatingToast } from "@/components/floating-toast"
import { getLocalDateKey } from "@/lib/local-date"
import { isAndroidTest } from "@/lib/android-test"

type Installed = { apk: number; ui: number; pending: number; failed: number; progress: number }
type Release = { apk: number; minimum: number; ui: number; notes: string; size: number }
type Updater = {
  ready(): Promise<Installed>
  status(): Promise<Installed>
  check(): Promise<Release>
  download(input: { ui: number }): Promise<Installed>
  restart(): Promise<void>
  openApk(): Promise<void>
}

const UpdateCard = React.createContext<React.ReactNode>(null)
export function InterfaceUpdateCard() {
  return <>{React.useContext(UpdateCard)}</>
}

const HasUpdate = React.createContext(false)

export function UpdateDot() {
  const { t } = useLanguage()
  return React.useContext(HasUpdate) ? (
    <span role="status" className="absolute end-1 top-1 size-2.5 rounded-full bg-[#bf7925] ring-2 ring-background dark:bg-[#f5d08b]">
      <span className="sr-only">{t("يوجد تحديث متاح")}</span>
    </span>
  ) : null
}

const promptKey = "test-update-prompt-v1"
const autoKey = "test-interface-auto-v1"
const checkKey = "test-interface-check-v1"
const availableKey = "test-update-available-v1"

function installedVersion(data: Installed) {
  return data.apk + "/" + data.ui
}

export function needsUpdateCheck(previous: number, now = new Date()) {
  const elapsed = now.getTime() - previous
  return !previous || elapsed < 0 || elapsed >= 3_600_000 || getLocalDateKey(new Date(previous)) !== getLocalDateKey(now)
}

function promptStamp(release: Release) {
  return getLocalDateKey() + "/" + release.apk + "/" + release.ui
}

function read(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

function autoEnabled(apk: number) {
  const choice = read(autoKey)
  return choice === "on" || (apk >= 18 && choice === null)
}

function formatCheck(time: number) {
  const date = new Date(time)
  return date.toDateString() === new Date().toDateString()
    ? "اليوم " + date.toLocaleTimeString("ar-EG", { hour: "numeric", minute: "2-digit" })
    : date.toLocaleDateString("ar-EG", { day: "numeric", month: "short" })
}

function version(ui: number) {
  return (ui / 100).toFixed(2)
}

export function updateKind(installed: Installed, release: Release) {
  if (installed.pending) return "pending"
  if (installed.apk < release.minimum || release.apk > installed.apk) return "apk"
  if (release.ui <= installed.failed && release.ui > installed.ui) return "failed"
  if (release.ui > installed.ui && release.size > 0) return "interface"
  return "current"
}

export function InterfaceUpdates({ children }: { children: React.ReactNode }) {
  const { t, dir } = useLanguage()
  const bridge = React.useRef<Updater | undefined>(undefined)
  const [installed, setInstalled] = React.useState<Installed>()
  const [release, setRelease] = React.useState<Release>()
  const [last, setLast] = React.useState(0)
  const [automatic, setAutomatic] = React.useState(false)
  const [queued, setQueued] = React.useState(false)
  const [prompt, setPrompt] = React.useState(false)
  const [opening, setOpening] = React.useState(false)
  const [browserOpened, setBrowserOpened] = React.useState(false)
  const panelRef = React.useRef<HTMLDivElement>(null)
  const running = React.useRef(false)
  const lastCheck = React.useRef(0)
  const [checking, setChecking] = React.useState(false)
  const [progress, setProgress] = React.useState<number>()
  const [error, setError] = React.useState("")
  const [notice, setNotice] = React.useState("")

  const download = React.useCallback(async (next: Release, background = false) => {
    const api = bridge.current
    if (!api) return
    setError("")
    setProgress(0)
    const timer = window.setInterval(() => {
      void api
        .status()
        .then((data) => {
          if (data.progress >= 0)
            setProgress((previous) => (previous === undefined ? undefined : data.progress))
        })
        .catch(() => {})
    }, 500)
    try {
      setInstalled(await api.download({ ui: next.ui }))
      save(availableKey, "")
      if (background && !panelRef.current) setQueued(true)
    } catch (e) {
      setError(
        e instanceof Error && e.message === "space"
          ? "المساحة غير كافية للتحديث."
          : "لم يكتمل التحديث. النسخة الحالية ما زالت تعمل.",
      )
    } finally {
      clearInterval(timer)
      setProgress(undefined)
    }
  }, [])

  const check = React.useCallback(
    async (current: Installed, background: boolean) => {
      const api = bridge.current
      if (!api || running.current || current.pending) return
      running.current = true
      setQueued(false)
      setBrowserOpened(false)
      setError("")
      setChecking(true)
      setRelease(undefined)
      try {
        const next = await api.check()
        setRelease(next)
        const time = Date.now()
        lastCheck.current = time
        setLast(time)
        save("test-last-checked-apk", String(current.apk))
        const kind = updateKind(current, next)
        const available = kind === "apk" || kind === "interface"
        const stage = background && kind === "interface" && autoEnabled(current.apk)
        // A new release may be offered today even when an older one was dismissed.
        const offer = background && available && !stage && !panelRef.current && read(promptKey) !== promptStamp(next)
        // Wait for actual presentation before throttling a queued offer.
        if (!offer) save(checkKey, String(time))
        // Only a hint for the menu. Downloads always need a new native signature check after relaunch.
        save(availableKey, available ? installedVersion(current) : "")
        if (stage) await download(next, true)
        else if (offer) setQueued(true)
      } catch {
        setError("تعذّر التحقق من التحديثات. راجع الاتصال وحاول مجددًا.")
      } finally {
        running.current = false
        setChecking(false)
      }
    },
    [download],
  )

  async function restart() {
    if (!bridge.current || opening) return
    setOpening(true)
    setError("")
    try {
      await bridge.current.restart()
    } catch {
      setError("تعذّرت إعادة التشغيل. أغلق التطبيق بالكامل وافتحه لتفعيل التحديث.")
    } finally {
      setOpening(false)
    }
  }

  async function openApk() {
    if (!bridge.current || opening) return
    setOpening(true)
    setError("")
    try {
      await bridge.current.openApk()
      setBrowserOpened(true)
    } catch {
      setError("تعذّر فتح المتصفح. حاول مرة أخرى.")
    } finally {
      setOpening(false)
    }
  }

  React.useEffect(() => {
    if (!isAndroidTest()) return
    const api = (window as Window & { Capacitor?: { Plugins?: { InterfaceUpdates?: Updater } } }).Capacitor
      ?.Plugins?.InterfaceUpdates
    if (!api) return
    bridge.current = api
    let disposed = false
    const previous = Number(read(checkKey)) || 0
    lastCheck.current = previous
    setLast(previous)
    void api
      .ready()
      .then((current) => {
        if (disposed) return
        setAutomatic(autoEnabled(current.apk))
        if (current.apk >= 18 && read("test-last-checked-apk") !== String(current.apk)) {
          lastCheck.current = 0
          setLast(0)
        }
        setInstalled(current)
        if (current.failed > current.ui && Number(read("test-interface-failure-v1")) !== current.failed) {
          setNotice("تعذّر تشغيل التحديث. استعدنا النسخة السابقة.")
          save("test-interface-failure-v1", String(current.failed))
        }
      })
      .catch(() => {
        if (!disposed) setNotice("تعذّر قراءة إصدار التطبيق.")
      })
    return () => {
      disposed = true
    }
  }, [])

  React.useEffect(() => {
    if (!installed || installed.pending || progress !== undefined || prompt || queued) return
    const resume = () => {
      if (!document.hidden && needsUpdateCheck(lastCheck.current)) void check(installed, true)
    }
    resume()
    document.addEventListener("visibilitychange", resume)
    window.addEventListener("online", resume)
    return () => {
      document.removeEventListener("visibilitychange", resume)
      window.removeEventListener("online", resume)
    }
  }, [installed, progress, check, prompt, queued])

  // Let the opening reflection, reader and other dialogs finish before presenting an update.
  React.useEffect(() => {
    if (!queued) return
    let timer: number | undefined
    const blocked = () => document.hidden || !!document.querySelector(
      'dialog[open], :is([role="dialog"], [role="alertdialog"]):not(dialog, [hidden], [aria-hidden="true"], [data-state="closed"])',
    )
    const present = () => {
      if (blocked()) {
        window.clearTimeout(timer)
        timer = undefined
      } else if (timer === undefined) {
        // Give the opening reminder time to mount or finish closing.
        timer = window.setTimeout(() => {
          timer = undefined
          if (blocked()) return
          lastCheck.current = Date.now()
          save(checkKey, String(lastCheck.current))
          if (release) save(promptKey, promptStamp(release))
          setQueued(false)
          setPrompt(true)
        }, 400)
      }
    }
    const observer = new MutationObserver(present)
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["open", "hidden", "aria-hidden", "data-state"],
    })
    document.addEventListener("visibilitychange", present)
    present()
    return () => {
      window.clearTimeout(timer)
      observer.disconnect()
      document.removeEventListener("visibilitychange", present)
    }
  }, [queued, release])

  function dismissPrompt() {
    if (installed?.pending) setNotice("")
    setPrompt(false)
  }

  const kind = installed && release ? updateKind(installed, release) : undefined
  const busy = checking || opening || progress !== undefined
  const available = kind === "interface" || kind === "apk"
  const title = t(error
    ? "تعذّر التحديث"
    : progress !== undefined
      ? "جارٍ تنزيل الواجهة"
      : installed?.pending
        ? "التحديث جاهز"
        : checking
          ? "جارٍ التحقق…"
          : kind === "current"
            ? "لديك أحدث إصدار"
            : kind === "failed"
              ? "استعدنا النسخة السابقة"
              : kind === "apk"
                ? "تحديث التطبيق متاح"
                : kind === "interface"
                  ? "تحديث الواجهة متاح"
                  : "جاهز للتحقّق")
  const Mark =
    error || kind === "failed"
      ? CircleAlert
      : busy
        ? RefreshCw
        : installed?.pending || kind === "current"
          ? Check
          : available
            ? Download
            : TmaninaMark
  const remembered =
    installed && !release && !busy && !installed.pending && read(availableKey) === installedVersion(installed)
  const panel = installed && (
    <Dialog.Portal>
      <Dialog.Overlay className={s.backdrop} />
      <Dialog.Content ref={panelRef} aria-describedby={undefined} dir={dir} data-prompt={prompt} className={ed.edition + " " + s.panel}>
        <header className={ed.hero + " " + s.banner}>
          <div className={s.top}>
            <Dialog.Title>{t("تحديثات التطبيق")}</Dialog.Title>
            <Dialog.Close aria-label={t("إغلاق التحديثات")}>
              <X size={19} />
            </Dialog.Close>
          </div>
          <div className={s.medal} aria-hidden>
            {kind === "apk" && !error ? <Smartphone /> : <Mark className={busy ? "animate-spin" : ""} />}
          </div>
          <div role="status" className={s.headline}>
            {prompt && available && !busy && !error && !browserOpened
              ? kind === "apk"
                ? t("تحديث جديد لطمأنينة")
                : t("يوجد تحديث جديد")
              : browserOpened
                ? t("أكمل التثبيت من التنزيلات")
                : title}
          </div>
          <p>
            {prompt ? (
              <bdi>{kind === "apk" ? "APK · " + release?.apk : t("إصدار الواجهة") + " " + version(installed.pending || release?.ui || installed.ui)}</bdi>
            ) : <>طمأنينة · <bdi>APK {installed.apk}</bdi></>}
          </p>
        </header>
        <div className={s.body}>
          {!prompt && <div className={s.versions}>
            <div>
              {kind === "apk" ? t("التطبيق الحالي") : t("الواجهة الحالية")}
              <bdi>{kind === "apk" ? "APK " + installed.apk : version(installed.ui)}</bdi>
            </div>
            <div>
              {installed.pending
                ? t("الواجهة الجاهزة")
                : kind === "apk"
                  ? t("إصدار التطبيق")
                  : available
                    ? t("الواجهة الجديدة")
                    : t("آخر فحص ناجح")}
              <bdi>
                {installed.pending
                  ? version(installed.pending)
                  : kind === "apk"
                    ? "APK " + release?.apk
                    : available && release
                      ? version(release.ui)
                      : last
                        ? formatCheck(last)
                        : "—"}
              </bdi>
            </div>
          </div>}
          {(available || (prompt && installed.pending > 0)) && release?.notes && !error && progress === undefined && (
            <div className={s.notes}>
              <h3>{t("ما الجديد؟")}
                {kind === "interface" && <small>{(release.size / 1048576).toFixed(1)} {t("م.ب")}</small>}
              </h3>
              <p dir="auto">{release.notes}</p>
            </div>
          )}
          {error ? (
            <p className={s.message}>{t(error)}</p>
          ) : progress !== undefined ? (
            <div className={s.track}>
              <div>
                <span>{t("نسبة التنزيل")}</span>
                <bdi>{progress}%</bdi>
              </div>
              <progress value={progress} max={100} />
            </div>
          ) : installed.pending ? (
            <p className={s.message}>
              {installed.apk >= 18
                ? t("تم تنزيل التحديث بنجاح. أعد التشغيل لتفعيله الآن، أو اختر «لاحقًا» ليعمل عند التشغيل التالي.")
                : t("الواجهة جاهزة للتشغيل التالي. أغلق التطبيق بالكامل وافتحه عندما تنتهي.")}
            </p>
          ) : available && release ? (
            <div className={s.notes}>
              {kind === "apk" ? (
                <div className={s.guide}>
                  <ExternalLink size={18} />
                  <span>{t("يتطلّب هذا التحديث تنزيل ملف APK. بعد تنزيله، افتحه من «التنزيلات» ووافق على التحديث.")}</span>
                </div>
              ) : (
                <div className={s.guide}>
                  <RefreshCw size={17} />
                  {t("يُطبّق التحديث عند إعادة فتح التطبيق.")}
                </div>
              )}
            </div>
          ) : null}
          {available && release && progress === undefined && (
            <div className={prompt ? s.choices : "grid"}>
              <button
                className={s.primary}
                disabled={busy}
                onClick={() => {
                  if (kind === "interface") void download(release)
                  else void openApk()
                }}
              >
                {kind === "apk" ? <ExternalLink size={18} /> : <Download size={19} />}
                {kind === "apk" ? (browserOpened ? t("فتح التنزيل مجددًا") : t(prompt ? "تحديث الآن" : "تنزيل APK")) : t("تحديث الآن")}
              </button>
              {prompt && (
                <Dialog.Close className={s.later}>
                  {browserOpened ? (
                    t("إغلاق")
                  ) : (
                    <>
                      <Clock size={16} />
                      {t("لاحقًا")}
                    </>
                  )}
                </Dialog.Close>
              )}
            </div>
          )}
          {prompt && available && !browserOpened && progress === undefined && (
            <small className={s.tomorrow}>{t("عند اختيار «لاحقًا» سنذكّرك غدًا عند فتح التطبيق.")}</small>
          )}
          {installed.pending > 0 && (installed.apk >= 18 ? (
            <div className={s.choices}>
              <button className={s.primary} disabled={busy} onClick={() => void restart()}>
                <RefreshCw size={17} />
                {t("إعادة التشغيل الآن")}
              </button>
              <Dialog.Close className={s.later}>
                <Clock size={16} />
                {t("لاحقًا")}
              </Dialog.Close>
            </div>
          ) : prompt && <Dialog.Close className={s.primary}>{t("حسنًا")}</Dialog.Close>)}
          {!prompt && (
            <>
              {!installed.pending && progress === undefined && (
                <button
                  className={available ? s.secondary : s.primary}
                  disabled={busy}
                  onClick={() => void check(installed, false)}
                >
                  <RefreshCw size={17} className={checking ? "animate-spin" : ""} />
                  {t("التحقق من التحديثات")}
                </button>
              )}
              <button
                type="button"
                role="switch"
                aria-label={t("التحديث التلقائي")}
                aria-checked={automatic}
                className={s.preference}
                onClick={() => {
                  if (save(autoKey, automatic ? "off" : "on")) setAutomatic(!automatic)
                  else setError("تعذّر حفظ تفضيل التحديث.")
                }}
              >
                <span>
                  <strong>{t("التحديث التلقائي")}</strong>
                  <small>{t("تنزيل تحديثات الواجهة تلقائيًا دون سؤال")}</small>
                </span>
                <span aria-hidden className={s.toggle} />
              </button>
            </>
          )}
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  )
  const card = installed && (
    <Dialog.Root>
      <Dialog.Trigger
        onClick={() => {
          if (queued) save(checkKey, String(lastCheck.current))
          setQueued(false)
          if (remembered) void check(installed, false)
        }}
        className={s.summary}
        aria-label={t("تحديثات التطبيق")}
      >
        <span className={s.emblem}>
          <RefreshCw size={19} className={busy ? "animate-spin" : ""} />
        </span>
        <span>
          <strong>{t("تحديثات التطبيق")}</strong>
          <small>
            {busy || installed.pending || available || error || kind === "failed" ? (
              title
            ) : remembered ? (
              t("يوجد تحديث متاح")
            ) : (
              <>
                {t("إصدار الواجهة")} <bdi>{version(installed.ui)}</bdi>
              </>
            )}
          </small>
        </span>
        <ChevronLeft size={17} aria-hidden />
      </Dialog.Trigger>
      {!prompt && panel}
    </Dialog.Root>
  )
  return (
    <UpdateCard.Provider value={card}>
      <HasUpdate.Provider value={!!installed && (available || !!installed.pending || read(availableKey) === installedVersion(installed))}>
        {children}
      </HasUpdate.Provider>
      {prompt && (
        <Dialog.Root
          open
          onOpenChange={(open) => {
            if (!open) dismissPrompt()
          }}
        >
          {panel}
        </Dialog.Root>
      )}
      <FloatingToast
        message={t(notice)}
        isVisible={!!notice && !prompt}
        variant="info"
        onClose={() => setNotice("")}
      />
    </UpdateCard.Provider>
  )
}
