"use client"

import * as React from "react"
import { Download, RefreshCw } from "lucide-react"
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
  const card = installed && (
    <section
      aria-label="تحديثات التطبيق"
      className="mb-3 space-y-2 rounded-2xl border border-border bg-[var(--tint)] p-3 text-xs leading-5"
    >
      <h3 className="flex items-center gap-2 text-sm font-bold">
        <RefreshCw size={16} className={busy ? "animate-spin" : ""} />
        تحديثات التطبيق
      </h3>
      <p>
        أندرويد <bdi>TEST {installed.apk}</bdi> · الواجهة <bdi>{version(installed.ui)}</bdi>
      </p>
      <div role="status">
        {error ||
          (progress !== undefined ? (
            <>
              <p>تنزيل التحديث · {progress}%</p>
              <progress className="w-full" value={progress} max="100" />
            </>
          ) : installed.pending ? (
            <>
              الواجهة <bdi>{version(installed.pending)}</bdi> جاهزة للتشغيل التالي.
            </>
          ) : checking ? (
            "جارٍ التحقق…"
          ) : kind === "current" ? (
            "لديك أحدث إصدار."
          ) : kind === "failed" ? (
            "تعذّر تشغيل التحديث. عدنا إلى النسخة السليمة."
          ) : (
            release && (
              <>
                <b>
                  {kind === "apk" ? "يتطلب تحديث التطبيق" : "تحديث الواجهة"} ·{" "}
                  <bdi>{kind === "apk" ? "TEST " + release.apk : version(release.ui)}</bdi>
                </b>
                <p>{release.notes}</p>
              </>
            )
          ))}
      </div>
      {!busy && release && !installed.pending && (kind === "interface" || kind === "apk") && (
        <button
          type="button"
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--action)] text-white font-bold"
          onClick={() => {
            if (kind === "interface") void download(release)
            else void bridge.current?.openApk().catch(() => setError("تعذّر فتح صفحة التنزيل."))
          }}
        >
          <Download size={16} />
          {kind === "apk" ? "تنزيل APK" : "تحديث الآن · " + (release.size / 1048576).toFixed(1) + " م.ب"}
        </button>
      )}
      {!installed.pending && (
        <button
          type="button"
          disabled={busy}
          className="w-full min-h-11 rounded-xl bg-card text-sm font-bold disabled:opacity-60"
          onClick={() => void check(installed, false)}
        >
          التحقق من التحديثات
        </button>
      )}
      <label className="flex min-h-9 items-center gap-2 font-bold">
        <input
          type="checkbox"
          className="size-4 accent-[var(--action)]"
          checked={automatic}
          onChange={(e) => {
            if (save(autoKey, e.target.checked ? "on" : "off")) setAutomatic(e.target.checked)
            else setError("تعذّر حفظ تفضيل التحديث.")
          }}
        />
        تنزيل تحديثات الواجهة تلقائيًا
      </label>
      {last > 0 && (
        <p className="text-muted-foreground">
          آخر فحص ناجح ·{" "}
          {new Date(last).toLocaleString("ar-EG", {
            day: "numeric",
            month: "short",
            hour: "numeric",
            minute: "2-digit",
          })}
        </p>
      )}
    </section>
  )
  return (
    <UpdateCard.Provider value={card}>
      {children}
      <FloatingToast message={notice} isVisible={!!notice} variant="info" onClose={() => setNotice("")} />
    </UpdateCard.Provider>
  )
}
