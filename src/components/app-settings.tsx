"use client"

import { useBackStep } from "@/components/use-back-step"
import { useEffect, useRef, useState } from "react"
import { BookOpen, Check, Moon, Settings2, Sun, Type, Vibrate, Volume2, X } from "lucide-react"
import { useTheme } from "@/components/theme-provider"
import { useBeadPreference, useInterfaceFont, useMushafTheme } from "@/components/use-appearance"
import { fonts } from "@/lib/appearance"
import { OpeningSetting } from "@/components/opening-reminder"
import { FloatingToast } from "@/components/floating-toast"
import ed from "./library-edition.module.css"
import s from "./app-settings.module.css"

export function AppSettings({ close }: { close: () => void }) {
  useBackStep(true, close, 20)
  const dialog = useRef<HTMLDialogElement>(null)
  const [font = "amiri", setFont] = useInterfaceFont()
  const { theme, setTheme } = useTheme()
  const { mode, setMode } = useMushafTheme()
  const [vibration, toggleVibration] = useBeadPreference("vibrationEnabled")
  const [sound, toggleSound] = useBeadPreference("tmanina_tasbih_sound")
  const [error, setError] = useState(false)

  useEffect(() => {
    const el = dialog.current!
    const overflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    el.showModal()
    return () => {
      el.close()
      document.body.style.overflow = overflow
    }
  }, [])

  return (
    <dialog
      ref={dialog}
      role="dialog"
      aria-labelledby="settings-title"
      dir="rtl"
      className={ed.edition + " " + s.dialog}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className={s.page}>
        <header className={ed.hero + " " + s.hero}>
          <div>
            <div className={ed.kicker}>
              <Settings2 size={17} />
              طمأنينة
            </div>
            <h2 id="settings-title">الإعدادات</h2>
          </div>
          <button aria-label="إغلاق الإعدادات" onClick={close}>
            <X size={21} />
          </button>
        </header>
        <div className={s.body}>
          <section className={s.section}>
            <div className={s.row}>
              <h3>
                <Type />
                خط التطبيق
              </h3>
              <button className={s.reset} disabled={font === "amiri"} onClick={() => setError(!setFont(null))}>
                {font === "amiri" ? "الأميري · الافتراضي" : "استعادة الأميري"}
              </button>
            </div>
            <div className={s.fonts}>
              {fonts.map(({ id, name }) => (
                <button
                  key={id}
                  aria-label={name}
                  aria-pressed={font === id}
                  style={{ fontFamily: "var(--type-" + id + ")" }}
                  onClick={() => setError(!setFont(id))}
                >
                  <span>{name}</span>
                  <i>{font === id && <Check size={14} strokeWidth={3} />}</i>
                </button>
              ))}
            </div>
            <p className={s.sample}>لحظات هادئة في يومك مع طمأنينة</p>
            <p>تحتفظ نصوص المصحف والكتب بخطوطها الأصلية.</p>
          </section>
          <section className={s.section}>
            <h3>
              <Sun />
              مظهر التطبيق
            </h3>
            <div className={s.options} role="group" aria-label="مظهر التطبيق">
              <button aria-pressed={theme === "light"} onClick={() => setTheme("light")}>
                <Sun />
                فاتح
              </button>
              <button aria-pressed={theme === "dark"} onClick={() => setTheme("dark")}>
                <Moon />
                داكن
              </button>
            </div>
            <hr />
            <h3>
              <BookOpen />
              مظهر المصحف
            </h3>
            <div className={s.options} role="group" aria-label="مظهر المصحف">
              <button aria-pressed={mode === "auto"} onClick={() => setError(!setMode("auto"))}>
                كالتطبيق
              </button>
              <button aria-pressed={mode === "light"} onClick={() => setError(!setMode("light"))}>
                فاتح
              </button>
              <button aria-pressed={mode === "dark"} onClick={() => setError(!setMode("dark"))}>
                داكن
              </button>
            </div>
            <p>يمكنك تغييره أيضًا من زر الشمس أو القمر داخل المصحف.</p>
          </section>
          <section className={s.section}>
            <h3>
              <Volume2 />
              المسبحة
            </h3>
            <button
              className={s.switch}
              role="switch"
              aria-checked={vibration}
              onClick={() => setError(!toggleVibration())}
            >
              <Vibrate />
              الاهتزاز عند العدّ
              <span />
            </button>
            <button
              className={s.switch}
              role="switch"
              aria-checked={sound}
              onClick={() => setError(!toggleSound())}
            >
              <Volume2 />
              صوت الخرز
              <span />
            </button>
          </section>
          <OpeningSetting />
        </div>
        <FloatingToast
          message="تعذّر حفظ الإعداد على جهازك."
          variant="warning"
          isVisible={error}
          onClose={() => setError(false)}
        />
      </div>
    </dialog>
  )
}
