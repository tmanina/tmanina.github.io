"use client"

import * as React from "react"
import * as Dialog from "@radix-ui/react-dialog"
import ed from "./library-edition.module.css"
import s from "./interface-updates.module.css"
import { TmaninaMark } from "@/components/tmanina-mark"
import { Download, RefreshCw, ChevronLeft, Check, CircleAlert, X } from "lucide-react"
import { FloatingToast } from "@/components/floating-toast"
import { isAndroidTest } from "@/lib/android-test"

type Installed = { apk: number; ui: number; pending: number; failed: number; progress: number }
type Release = { apk: number; minimum: number; ui: number; notes: string; size: number }
type Updater = {
  ready(): Promise<Installed>
  status(): Promise<Installed>
  check(): Promise<Release>
  download(input: { ui: number }): Promise<Installed>
  openApk(): Promise<void>
}

const UpdateCard = React.createContext<React.ReactNode>(null)
export function InterfaceUpdateCard() {
  return <>{React.useContext(UpdateCard)}</>
}

const autoKey = "test-interface-auto-v1"
const checkKey = "test-interface-check-v1"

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
  if (installed.apk < release.minimum) return "apk"
  if (release.ui <= installed.failed && release.ui > installed.ui) return "failed"
  if (release.ui > installed.ui && release.size > 0) return "interface"
  if (release.apk > installed.apk) return "apk"
  return "current"
}

export function InterfaceUpdates({ children }: { children: React.ReactNode }) {
  const bridge = React.useRef<Updater | undefined>(undefined)
  const [installed, setInstalled] = React.useState<Installed>()
  const [release, setRelease] = React.useState<Release>()
  const [last, setLast] = React.useState(0)
  const [automatic, setAutomatic] = React.useState(true)
  const [checking, setChecking] = React.useState(false)
  const [progress, setProgress] = React.useState<number>()
  const [error, setError] = React.useState("")
  const [notice, setNotice] = React.useState("")

  async function download(next: Release) {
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
      setNotice("تحديث الواجهة جاهز. سيُطبّق عند التشغيل التالي.")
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
  }

  async function check(current: Installed, background: boolean) {
    const api = bridge.current
    if (!api) return
    setError("")
    setChecking(true)
    setRelease(undefined)
    try {
      const next = await api.check()
      setRelease(next)
      const time = Date.now()
      setLast(time)
      save(checkKey, String(time))
      const kind = updateKind(current, next)
      if (background && kind === "interface" && read(autoKey) !== "off") await download(next)
      else if (background && (kind === "apk" || kind === "interface")) {
        setNotice(kind === "apk" ? "يتوفر إصدار أندرويد جديد في القائمة." : "يتوفر تحديث للواجهة في القائمة.")
      }
    } catch {
      setError("تعذّر التحقق من التحديثات. راجع الاتصال وحاول مجددًا.")
    } finally {
      setChecking(false)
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
    setLast(previous)
    setAutomatic(read(autoKey) !== "off")
    void api
      .ready()
      .then((current) => {
        if (disposed) return
        setInstalled(current)
        if (current.failed > current.ui && Number(read("test-interface-failure-v1")) !== current.failed) {
          setNotice("تعذّر تشغيل التحديث. استعدنا النسخة السابقة.")
          save("test-interface-failure-v1", String(current.failed))
        }
        if (!current.pending && (previous > Date.now() || Date.now() - previous >= 86400000))
          void check(current, true)
      })
      .catch(() => {
        if (!disposed) setNotice("تعذّر قراءة إصدار التطبيق.")
      })
    return () => {
      disposed = true
    }
  }, [])

  const kind = installed && release ? updateKind(installed, release) : undefined
  const busy = checking || progress !== undefined
  const available = kind === "interface" || kind === "apk"
  const title = error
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
                ? "تحديث أندرويد متاح"
                : kind === "interface"
                  ? "تحديث الواجهة متاح"
                  : "جاهز للتحقّق"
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
  const card = installed && (
    <Dialog.Root>
      <Dialog.Trigger className={s.summary} aria-label="تحديثات التطبيق">
        <span className={s.emblem}>
          <RefreshCw size={19} className={busy ? "animate-spin" : ""} />
        </span>
        <span>
          <strong>تحديثات التطبيق</strong>
          <small>
            {busy || installed.pending || available || error || kind === "failed" ? (
              title
            ) : (
              <>
                إصدار الواجهة <bdi>{version(installed.ui)}</bdi>
              </>
            )}
          </small>
        </span>
        <ChevronLeft size={17} aria-hidden />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className={s.backdrop} />
        <Dialog.Content aria-describedby={undefined} dir="rtl" className={ed.edition + " " + s.panel}>
          <header className={ed.hero + " " + s.banner}>
            <div className={s.top}>
              <Dialog.Title>تحديثات التطبيق</Dialog.Title>
              <Dialog.Close aria-label="إغلاق التحديثات">
                <X size={19} />
              </Dialog.Close>
            </div>
            <div className={s.medal} aria-hidden>
              <Mark className={busy ? "animate-spin" : ""} />
            </div>
            <div role="status" className={s.headline}>
              {title}
            </div>
            <p>
              طمأنينة · <bdi>TEST {installed.apk}</bdi>
            </p>
          </header>
          <div className={s.body}>
            <div className={s.versions}>
              <div>
                الواجهة الحالية<bdi>{version(installed.ui)}</bdi>
              </div>
              <div>
                {installed.pending
                  ? "الواجهة الجاهزة"
                  : kind === "apk"
                    ? "إصدار التطبيق"
                    : available
                      ? "الواجهة الجديدة"
                      : "آخر فحص ناجح"}
                <bdi>
                  {installed.pending
                    ? version(installed.pending)
                    : kind === "apk"
                      ? "TEST " + release?.apk
                      : available && release
                        ? version(release.ui)
                        : last
                          ? formatCheck(last)
                          : "—"}
                </bdi>
              </div>
            </div>
            {error ? (
              <p className={s.message}>{error}</p>
            ) : progress !== undefined ? (
              <div className={s.track}>
                <div>
                  <span>نسبة التنزيل</span>
                  <bdi>{progress}%</bdi>
                </div>
                <progress value={progress} max={100} />
              </div>
            ) : installed.pending ? (
              <p className={s.message}>
                الواجهة جاهزة للتشغيل التالي. أغلق التطبيق بالكامل وافتحه عندما تنتهي.
              </p>
            ) : available && release ? (
              <div className={s.notes}>
                <h3>
                  ما الجديد؟{kind === "interface" && <small>{(release.size / 1048576).toFixed(1)} م.ب</small>}
                </h3>
                <p>{release.notes}</p>
                {kind === "apk" && <p>يتطلب هذا الإصدار تثبيت ملف APK جديد بموافقتك.</p>}
              </div>
            ) : null}
            {!busy && available && release && !installed.pending && (
              <button
                className={s.primary}
                onClick={() => {
                  if (kind === "interface") void download(release)
                  else void bridge.current?.openApk().catch(() => setError("تعذّر فتح صفحة التنزيل."))
                }}
              >
                <Download size={19} />
                {kind === "apk" ? "تنزيل APK" : "تحديث الآن"}
              </button>
            )}
            {!installed.pending && progress === undefined && (
              <button
                className={available ? s.secondary : s.primary}
                disabled={busy}
                onClick={() => void check(installed, false)}
              >
                <RefreshCw size={17} className={checking ? "animate-spin" : ""} />
                التحقق من التحديثات
              </button>
            )}
            <button
              type="button"
              role="switch"
              aria-label="التحديث التلقائي"
              aria-checked={automatic}
              className={s.preference}
              onClick={() => {
                if (save(autoKey, automatic ? "off" : "on")) setAutomatic(!automatic)
                else setError("تعذّر حفظ تفضيل التحديث.")
              }}
            >
              <span>
                <strong>التحديث التلقائي</strong>
                <small>تطبيق الواجهة عند الفتح التالي</small>
              </span>
              <span aria-hidden className={s.toggle} />
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
  return (
    <UpdateCard.Provider value={card}>
      {children}
      <FloatingToast message={notice} isVisible={!!notice} variant="info" onClose={() => setNotice("")} />
    </UpdateCard.Provider>
  )
}
