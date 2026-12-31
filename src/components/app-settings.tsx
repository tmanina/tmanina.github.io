"use client"

import { useLanguage } from "@/components/language-provider"
import { useBackStep } from "@/components/use-back-step"
import { useEffect, useRef, useState } from "react"
import { IconTile } from "./navigation-shortcuts"
import { ExternalLink, FileText, Mail, ShieldCheck, Languages, BookOpen, Check, Moon, Settings, Sun, Type, Vibrate, Volume2, X } from "lucide-react"
import { useTheme } from "@/components/theme-provider"
import { useBeadPreference, useInterfaceFont, useMushafTheme } from "@/components/use-appearance"
import { LanguageChoices } from "./language-choice"
import { fonts } from "@/lib/appearance"
import { OpeningSetting } from "@/components/opening-reminder"
import { FloatingToast } from "@/components/floating-toast"
import ed from "./library-edition.module.css"
import s from "./app-settings.module.css"

const testInfoLinks = [
  { path: "sources", label: "المصادر والتراخيص", icon: FileText, tone: "blue" },
  { path: "privacy", label: "سياسة الخصوصية", icon: ShieldCheck, tone: "teal" },
  { path: "support", label: "التواصل والدعم", icon: Mail, tone: "gold" },
] as const

export function AppSettings({ close }: { close: () => void }) {
  const { language, setLanguage, dir, t } = useLanguage()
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
      dir={dir}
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
              <Settings size={17} />
              طمأنينة
            </div>
            <h2 id="settings-title">{t("الإعدادات")}</h2>
          </div>
          <button aria-label={t("إغلاق الإعدادات")} onClick={close}>
            <X size={21} />
          </button>
        </header>
        <div className={s.body}>
          <section className={s.section}>
            <h3 id="language-title"><Languages />{t("لغة التطبيق")}<small className={s.alternate}>{language === "ar" ? "Language" : "العربية"}</small></h3>
            <LanguageChoices selected={language} choose={(id) => setError(!setLanguage(id))} />
            <p>{t("تتغيّر القوائم والأزرار فقط. يظلّ القرآن والأذكار والكتب بالعربية.")}</p>
          </section>
          <section className={s.section}>
            <h3>
              <Sun />
              {t("مظهر التطبيق")}
            </h3>
            <div className={s.options} role="group" aria-label={t("مظهر التطبيق")}>
              <button aria-pressed={theme === "light"} onClick={() => setTheme("light")}>
                <Sun />
                {t("فاتح")}
              </button>
              <button aria-pressed={theme === "dark"} onClick={() => setTheme("dark")}>
                <Moon />
                {t("داكن")}
              </button>
            </div>
            <hr />
            <h3>
              <BookOpen />
              {t("مظهر المصحف")}
            </h3>
            <div className={s.options} role="group" aria-label={t("مظهر المصحف")}>
              <button aria-pressed={mode === "auto"} onClick={() => setError(!setMode("auto"))}>
                {t("كالتطبيق")}
              </button>
              <button aria-pressed={mode === "light"} onClick={() => setError(!setMode("light"))}>
                {t("فاتح")}
              </button>
              <button aria-pressed={mode === "dark"} onClick={() => setError(!setMode("dark"))}>
                {t("داكن")}
              </button>
            </div>
            <p>{t("يمكنك تغييره أيضًا من زر الشمس أو القمر داخل المصحف.")}</p>
          </section>
          <section className={s.section}>
            <div className={s.row}>
              <h3>
                <Type />
                {t("خط التطبيق")}
              </h3>
              <button className={s.reset} disabled={font === "amiri"} onClick={() => setError(!setFont(null))}>
                {font === "amiri" ? t("الأميري · الافتراضي") : t("استعادة الأميري")}
              </button>
            </div>
            <div className={s.fonts}>
              {fonts.map(({ id, name }) => (
                <button
                  key={id}
                  aria-label={t(name)}
                  aria-pressed={font === id}
                  style={{ fontFamily: "var(--type-" + id + ")" }}
                  onClick={() => setError(!setFont(id))}
                >
                  <span>{t(name)}</span>
                  <i>{font === id && <Check size={14} strokeWidth={3} />}</i>
                </button>
              ))}
            </div>
            <p className={s.sample}>{t("لحظات هادئة في يومك مع طمأنينة")}</p>
            <p>{t("تحتفظ نصوص المصحف والكتب بخطوطها الأصلية.")}</p>
          </section>
          <section className={s.section}>
            <h3>
              <Volume2 />
              {t("المسبحة")}
            </h3>
            <button
              className={s.switch}
              role="switch"
              aria-checked={vibration}
              onClick={() => setError(!toggleVibration())}
            >
              <Vibrate />
              {t("الاهتزاز عند العدّ")}
              <span />
            </button>
            <button
              className={s.switch}
              role="switch"
              aria-checked={sound}
              onClick={() => setError(!toggleSound())}
            >
              <Volume2 />
              {t("صوت الخرز")}
              <span />
            </button>
          </section>
          <OpeningSetting />
          {typeof document !== "undefined" && document.documentElement.dataset.pushEnv === "testing" && (
            <div className="divide-y divide-border rounded-3xl border border-border bg-card p-2">
            {testInfoLinks.map(({ path, label, icon, tone }) => (
              <a
                key={path}
                href={`https://tmanina-official.pages.dev/${path === "privacy" && language === "en" ? "privacy-en" : path}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-14 items-center gap-2.5 rounded-xl px-2 text-start text-[15px] font-bold hover:bg-[var(--tint)] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:text-base"
              >
                <IconTile icon={icon} tone={tone} small />
                {t(label)}
                <ExternalLink aria-hidden="true" size={15} className="ms-auto shrink-0 text-muted-foreground" />
              </a>
            ))}
            </div>
          )}
        </div>
        <FloatingToast
          message={t("تعذّر حفظ الإعداد على جهازك.")}
          variant="warning"
          isVisible={error}
          onClose={() => setError(false)}
        />
      </div>
    </dialog>
  )
}
