"use client"

import { useLanguage } from "@/components/language-provider"
import { useBackStep } from "@/components/use-back-step"
import ed from "./library-edition.module.css"
import ui from "./daily.module.css"
import * as React from "react"
import { createPortal } from "react-dom"
import {
  BookOpen,
  BookOpenText,
  RadioTower,
  ChevronLeft,
  MessageCircleMore,
  MoonStar,
  Send,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"

import type { Navigate } from "@/components/navigation-shortcuts"
import { normalizeArabic } from "./quran-reader/mushaf-index"

const endpoint = "https://tmanina-chat-test.cheer-icky-runner.workers.dev/chat"

const topics = [
  {
    label: "الأذكار",
    icon: BookOpen,
    pattern: /اذكار|ذكر|صباح|مساء|نوم/,
    view: "adhkar-list",
    text: "اختر أذكار الصباح أو المساء أو النوم، وتابع عدد التكرارات أثناء القراءة.",
  },
  {
    label: "المواقيت",
    icon: MoonStar,
    pattern: /صلا|صلو|مواقيت|اذان|فجر|عصر|مغرب|ظهر|عشاء/,
    view: "prayer-times",
    text: "تأكّد من المدينة المختارة لعرض مواقيت الصلاة، واضغط على الجرس بجوار الصلاة لضبط التنبيه.",
  },
  {
    label: "الختمة",
    icon: BookOpenText,
    pattern: /قران|ختم|ورد/,
    view: "khatma",
    text: "من خطة الختمة تقدر تتابع وردك اليومي وتعرف مقدار ما أنجزت.",
  },
  {
    label: "الإذاعات",
    icon: RadioTower,
    pattern: /اذاع|راديو|بث/,
    view: "media",
    id: "radio",
    text: "ابحث عن المحطة وشغّلها، ثم اضغط على رمز الساعة لاختيار موعد إيقاف البث.",
  },
  {
    label: "التذكيرات",
    icon: MoonStar,
    pattern: /تذكير|تنبيه|قيام|منبه/,
    view: "reminder-center",
    text: "اختر نوع التذكير واضبط وقته. راجع إذن الإشعارات على جهازك.",
  },
  {
    label: "نشاطي",
    icon: BookOpen,
    pattern: /نشاط|احصا|تقدم/,
    view: "dashboard",
    text: "تابع إنجازاتك خلال آخر سبعة أيام، واختر البطاقات التي تظهر من زر تخصيص.",
  },
]

type ChatMessage = {
  sender: "user" | "bot"
  text: string
  topic?: (typeof topics)[number]
  sources?: string[]
}

export function FloatingChat({ compact = false, navigate }: { compact?: boolean; navigate: Navigate }) {
  const { t } = useLanguage()
  const panel = React.useRef<HTMLDivElement>(null)
  const [isOpen, setIsOpen] = React.useState(false)
  useBackStep(isOpen, () => setIsOpen(false), 10)
  const [messages, setMessages] = React.useState<ChatMessage[]>([
    {
      sender: "bot",
      text: "السلام عليكم ورحمة الله وبركاته.\nأقدر أساعدك توصل لأقسام طمأنينة. جرّب «إزاي أضبط مؤقت الراديو؟»",
    },
  ])
  const [available, setAvailable] = React.useState(false)
  const [online, setOnline] = React.useState(false)
  const [busy, setBusy] = React.useState(false)

  React.useEffect(() => {
    if (!isOpen || document.documentElement.dataset.pushEnv !== "testing") return
    const controller = new AbortController()
    fetch(endpoint, { signal: controller.signal, cache: "no-store", referrerPolicy: "no-referrer" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => setAvailable(data?.ready === true))
      .catch(() => {
        if (!controller.signal.aborted) setAvailable(false)
      })
    return () => controller.abort()
  }, [isOpen])

  const [input, setInput] = React.useState("")
  const messagesEndRef = React.useRef<HTMLDivElement | null>(null)
  const inputRef = React.useRef<HTMLInputElement | null>(null)
  const toggleBtnRef = React.useRef<HTMLButtonElement | null>(null)
  const wasOpen = React.useRef(false)

  const scrollToBottom = () => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" })
    }
  }

  React.useLayoutEffect(() => {
    if (!isOpen) return
    const viewport = window.visualViewport
    function fit() {
      const nav = document.querySelector(".bottom-nav")?.getBoundingClientRect()
      const edge = Math.min(
        nav?.height ? nav.top : innerHeight,
        (viewport?.offsetTop ?? 0) + (viewport?.height ?? innerHeight),
      )
      panel.current?.style.setProperty("--room", Math.max(0, edge - (viewport?.offsetTop ?? 0) - 22) + "px")
      panel.current?.style.setProperty("--floor", Math.max(10, innerHeight - edge + 10) + "px")
    }
    fit()
    viewport?.addEventListener("resize", fit)
    viewport?.addEventListener("scroll", fit)
    window.addEventListener("resize", fit)
    return () => {
      viewport?.removeEventListener("resize", fit)
      viewport?.removeEventListener("scroll", fit)
      window.removeEventListener("resize", fit)
    }
  }, [isOpen])
  // Focus management: focus input when chat opens, return focus to toggle button when closed
  React.useEffect(() => {
    if (isOpen) {
      wasOpen.current = true
      // Small delay to allow animation to start before focusing
      const timer = setTimeout(() => {
        inputRef.current?.focus()
      }, 100)
      return () => clearTimeout(timer)
    } else if (wasOpen.current) {
      wasOpen.current = false
      // Return focus to the toggle button when chat closes.
      // The button re-renders visible when isOpen flips to false, so wait
      // one frame before focusing to avoid targeting a display:none element.
      const timer = requestAnimationFrame(() => {
        toggleBtnRef.current?.focus()
      })
      return () => cancelAnimationFrame(timer)
    }
  }, [isOpen])

  React.useEffect(() => {
    if (isOpen) {
      scrollToBottom()
    }
  }, [messages, isOpen])

  const handleToggle = () => {
    setIsOpen((prev) => !prev)
  }

  // Trap focus within the chat panel when open (Escape closes)
  const handlePanelKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" && isOpen) {
      e.preventDefault()
      setIsOpen(false)
      return
    }
    // Basic focus trap: if Tab is pressed, keep focus within the panel
    if (e.key === "Tab" && isOpen) {
      const panel = e.currentTarget
      const focusable = panel.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
      )
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
  }

  async function sendQuestion(question: string) {
    setBusy(true)
    setInput("")
    setMessages((prev) => [...prev.slice(-18), { sender: "user", text: question }])
    const timeout = new AbortController()
    const timer = window.setTimeout(() => timeout.abort(), 30000)
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        signal: timeout.signal,
        referrerPolicy: "no-referrer",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      })
      if (!response.ok) throw Error()
      const result = await response.json()
      if (typeof result?.text !== "string" || !result.text.trim()) throw Error()
      const sources = Array.isArray(result.sources)
        ? result.sources.filter((url: unknown) => typeof url === "string" && /^https:\/\//.test(url))
        : []
      setMessages((prev) => [...prev, { sender: "bot", text: result.text, sources }])
    } catch {
      setMessages((prev) => [
        ...prev,
        { sender: "bot", text: "تعذّر جلب الإجابة. جرّب لاحقًا أو استخدم اختصارات التطبيق." },
      ])
    } finally {
      clearTimeout(timer)
      setBusy(false)
    }
  }

  function ask(question: string, topic?: (typeof topics)[number]) {
    const text = question.trim()
    if (!text || busy) return
    if (!topic) inputRef.current?.focus({ preventScroll: true })
    if (!topic && online && available) return void sendQuestion(text)
    const query = normalizeArabic(text)
    const match = topic ?? topics.find((item) => item.pattern.test(query))
    setMessages((prev) => [
      ...prev.slice(-18),
      { sender: "user", text },
      {
        sender: "bot",
        topic: match,
        text:
          match?.text ??
          "أساعدك في استخدام التطبيق فقط. اسألني عن التذكيرات أو نشاطك أو اختر قسمًا من الاختصارات. للمسائل الشرعية يُرجى سؤال أهل العلم.",
      },
    ])
    setInput("")
  }

  return (
    <>
      {/* نافذة الدردشة */}
      {isOpen &&
        createPortal(
          <div
            ref={panel}
            className={ui.chat + " " + ed.edition}
            dir="rtl"
            role="dialog"
            aria-modal="true"
            aria-label={t("المساعد الديني")}
            onKeyDown={handlePanelKeyDown}
          >
            <div className={ui.panel}>
              <div className={ed.hero + " " + ui.chatHead}>
                <MessageCircleMore size={25} aria-hidden />
                <div className="flex-1">
                  <h2>{t("مساعد طمأنينة")}</h2>
                  <p>
                    {online && available
                      ? t("إجابات آلية · تحقّق من المصادر واسأل أهل العلم")
                      : t("دليل محلي للأقسام · لا يقدّم فتاوى")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleToggle}
                  className="rounded-full p-1 flex items-center justify-center bg-white/20 hover:bg-white/30 transition-colors"
                  style={{ width: "32px", height: "32px" }}
                  aria-label={t("إغلاق المساعد الديني")}
                >
                  <X className="size-5" aria-hidden="true" />
                </button>
              </div>

              {/* محتوى الدردشة */}
              <div className={ui.conversation}>
                {/* الرسائل */}
                <div role="log" aria-live="polite" className={ui.messages}>
                  {messages.map((msg, index) => (
                    <div
                      key={index}
                      className={msg.sender === "user" ? "flex justify-end mb-2" : "flex mb-2"}
                    >
                      <div className={ui.bubble} data-user={msg.sender === "user"}>
                        <p>{msg.text}</p>
                        {msg.sources?.map((url, index) => (
                          <a
                            key={index}
                            className="block underline"
                            href={url}
                            rel="noopener noreferrer"
                            target="_blank"
                          >
                            {t("المصدر")} {index + 1} · {url.split("/")[2]}
                          </a>
                        ))}
                        {msg.topic && (
                          <button
                            type="button"
                            className={ed.tag + " mt-2 min-h-10"}
                            onClick={() => {
                              if (!msg.topic) return
                              setIsOpen(false)
                              navigate(msg.topic.view, msg.topic.id)
                            }}
                          >
                            فتح {msg.topic.label} <ChevronLeft size={16} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  {busy && <p role="status">{t("جارٍ تحضير الإجابة…")}</p>}
                  <div ref={messagesEndRef} />
                </div>

                {/* أزرار سريعة */}
                <div className="border-t border-border px-2.5 pb-1 pt-2 md:px-3">
                  {available && (
                    <label className="flex gap-2 items-center pb-2 text-xs">
                      <input
                        type="checkbox"
                        checked={online}
                        disabled={busy}
                        onChange={(e) => setOnline(e.target.checked)}
                      />
                      {t("إرسال سؤالي إلى Dahl للإجابة الآلية")}
                    </label>
                  )}
                  <div className={ui.quick}>
                    {topics.slice(0, 4).map((topic) => (
                      <Button
                        key={topic.label}
                        variant="outline"
                        disabled={busy}
                        size="sm"
                        onClick={() => ask(topic.label, topic)}
                      >
                        <topic.icon aria-hidden />
                        <small>{topic.label}</small>
                      </Button>
                    ))}
                  </div>
                </div>

                {/* إدخال الرسائل */}
                <form
                  onSubmit={(event) => {
                    event.preventDefault()
                    ask(input)
                  }}
                  className="flex items-center gap-2 border-t border-border px-2.5 py-2 md:px-3"
                >
                  <input
                    ref={inputRef}
                    type="text"
                    aria-label={t("اكتب سؤالك")}
                    className="flex h-11 min-w-0 w-full rounded-2xl border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                    placeholder={available && online ? t("اكتب سؤالك…") : t("ابحث عن قسم أو ميزة…")}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    maxLength={300}
                  />
                  <Button
                    type="submit"
                    variant="default"
                    size="lg"
                    disabled={busy || !input.trim()}
                    className="h-11 min-w-11 rounded-2xl px-3"
                    aria-label={t("إرسال السؤال")}
                  >
                    <Send aria-hidden="true" />
                  </Button>
                </form>
              </div>
            </div>
          </div>,
          document.body,
        )}

      <button
        ref={toggleBtnRef}
        type="button"
        onClick={handleToggle}
        className={`size-10 items-center justify-center rounded-full outline-offset-2 outline-[hsl(var(--primary))] hover:brightness-95 xl:fixed xl:left-5 xl:bottom-[90px] xl:size-14 ${compact ? "text-[hsl(var(--primary))] xl:bg-[var(--tint)]" : "bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))] shadow-sm"} ${isOpen ? "hidden" : "flex"}`}
        aria-label={t("المساعد الديني")}
        aria-expanded={isOpen}
      >
        <MessageCircleMore className="size-5 xl:size-7" strokeWidth={1.9} aria-hidden="true" />
      </button>
    </>
  )
}
