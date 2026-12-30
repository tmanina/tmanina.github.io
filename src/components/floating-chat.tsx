"use client"

import { parseCommand, type Recitation } from "./assistant-commands"
import { selection, type Choice } from "./assistant-search"
import { controlPlayer } from "./assistant-player"
import { FloatingToast } from "./floating-toast"
import { localVoice } from "./local-voice"
import { useTheme } from "./theme-provider"
import { Mic, Square, Headphones, Compass } from "lucide-react"
import { useLanguage } from "@/components/language-provider"
import { afterClosingStep, useBackStep } from "@/components/use-back-step"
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

type ChatProps = {
  assistantSlot: HTMLDivElement | null
  compact?: boolean
  navigate: Navigate
  recite: (request: Recitation) => void
  readPage: (page?: number) => void
}

export function FloatingChat({ assistantSlot, compact = false, navigate, recite, readPage }: ChatProps) {
  const { language, dir, t } = useLanguage()
  const { setTheme } = useTheme()
  const en = language === "en"
  const [transcript, setTranscript] = React.useState("")
  const [listening, setListening] = React.useState(false)
  const [voiceHint, setVoiceHint] = React.useState("")
  const [phoneMode, setPhoneMode] = React.useState<"offer" | "active" | null>(null)
  const voiceSession = React.useRef(0)
  const voice = localVoice()
  const panel = React.useRef<HTMLDivElement>(null)
  const [isOpen, setIsOpen] = React.useState(false)
  useBackStep(isOpen, () => setIsOpen(false), 10)
  const [choices, setChoices] = React.useState<Choice[]>([])
  const [messages, setMessages] = React.useState<ChatMessage[]>([
    {
      sender: "bot",
      text: en
        ? "What would you like to do? Try “Play surah 18” or “Open morning adhkar”."
        : "السلام عليكم، تحب أعمل لك إيه؟ جرّب «شغّل الكهف بصوت المنشاوي» أو «افتح المصحف صفحة ٢٥٠».",
    },
  ])
  const [available, setAvailable] = React.useState(false)
  const [checkService, setCheckService] = React.useState(false)
  const [online, setOnline] = React.useState(false)
  const [busy, setBusy] = React.useState(false)

  React.useEffect(() => {
    if (!isOpen) {
      setChoices([])
      setCheckService(false)
      setOnline(false)
      setAvailable(false)
      return
    }
    if (!checkService || document.documentElement.dataset.pushEnv !== "testing") return
    const controller = new AbortController()
    fetch(endpoint, { signal: controller.signal, cache: "no-store", referrerPolicy: "no-referrer" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => setAvailable(data?.ready === true))
      .catch(() => {
        if (!controller.signal.aborted) setAvailable(false)
      })
    return () => controller.abort()
  }, [isOpen, checkService])

  const [input, setInput] = React.useState("")
  const messagesEndRef = React.useRef<HTMLDivElement | null>(null)
  const inputRef = React.useRef<HTMLInputElement | null>(null)
  const toggleBtnRef = React.useRef<HTMLButtonElement | null>(null)
  const wasOpen = React.useRef(false)

  const scrollToBottom = () => {
    if (messages.length > 1 && messagesEndRef.current) {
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

  function reply(text: string, response: string) {
    setMessages((prev) => [
      ...prev.slice(-18),
      ...(text ? [{ sender: "user" as const, text }] : []),
      { sender: "bot", text: response },
    ])
  }

  function ask(question: string, topic?: (typeof topics)[number], spoken = false) {
    const text = question.trim()
    if (!text || busy) return
    setInput("")
    setVoiceHint("")
    const selected = !topic && choices.length ? selection(text, choices) : undefined
    setChoices([])
    if (selected === null) return reply(text, en ? "Okay. What should I look for?" : "تمام، تحب أدوّر على إيه؟")
    const cmd = selected
      ? "view" in selected.request
        ? { kind: "open" as const, ...selected.request }
        : { kind: "browse" as const, request: selected.request }
      : !topic && parseCommand(text)
    if (!cmd && !topic && !spoken && online && available) return void sendQuestion(text)
    if (cmd) {
      if (cmd.kind === "suggest") {
        setChoices(cmd.choices)
        const label = cmd.choices[0].label
        return reply(text, cmd.choices.length === 1
          ? en ? `Did you mean ${label}?` : `تقصد ${label}؟`
          : en ? "Which one do you mean?" : "تقصد أنهي واحد؟")
      }
      if (cmd.kind === "answer") return reply(text, cmd.text)
      if (cmd.kind === "theme") {
        setTheme(cmd.theme)
        return reply(text, en ? "Appearance updated." : "تم تغيير مظهر التطبيق.")
      }
      if (cmd.kind === "control") {
        const action = cmd.action
        if (typeof action === "object" && "station" in action && !navigator.onLine)
          return reply(text, en ? "Live radio needs internet." : "البث المباشر يحتاج اتصالًا بالإنترنت.")
        if (!controlPlayer(action))
          return reply(text, en ? "Start a recitation or radio station first." : "شغّل تلاوة أو إذاعة أولًا.")
        if (typeof action === "object" && "minutes" in action)
          return reply(
            text,
            action.minutes
              ? en
                ? `Sleep timer · ${action.minutes} min`
                : `هوقف الصوت بعد ${action.minutes} دقيقة.`
              : en
                ? "Timer cancelled."
                : "ألغيت المؤقّت.",
          )
        return reply(
          text,
          action === "pause"
            ? en
              ? "Paused."
              : "تم الإيقاف مؤقتًا."
            : en
              ? "Starting playback…"
              : "جارٍ التشغيل…",
        )
      }
      if ((cmd.kind === "audio" || (cmd.kind === "browse" && "surah" in cmd.request)) && !navigator.onLine)
        return reply(
          text,
          en
            ? "Streaming recitations requires internet."
            : "التلاوات في المشغّل تحتاج إنترنت. تقدر تفتح السورة للقراءة بدون نت.",
        )
      if (spoken) setTranscript(text)
      setIsOpen(false)
      afterClosingStep(() => {
        if (cmd.kind === "audio" || cmd.kind === "browse") recite(cmd.request)
        else if (cmd.kind === "page") readPage(cmd.page)
        else navigate(cmd.view, cmd.id)
      })
      return
    }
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
          (en ? "Try a reader, a lesson, or a section such as prayer times." : "أساعدك في استخدام التطبيق فقط. اسألني عن التذكيرات أو نشاطك أو اختر قسمًا من الاختصارات. للمسائل الشرعية يُرجى سؤال أهل العلم."),
      },
    ])
    setInput("")
  }

  function cancelVoice() {
    voiceSession.current++
    setListening(false)
    void voice?.cancel().catch(() => {})
  }

  React.useEffect(() => {
    if (!isOpen) return
    return () => {
      voiceSession.current++
      void localVoice()
        ?.cancel()
        .catch(() => {})
      setListening(false)
      setVoiceHint("")
    }
  }, [isOpen])

  async function dictate(phone = false) {
    if (!voice || online) return
    if (listening) return cancelVoice()
    const session = ++voiceSession.current
    setVoiceHint("")
    setPhoneMode(phone ? "active" : null)
    setListening(true)
    try {
      const result = phone ? await voice.phoneDictation({ language }) : await voice.listen({ language })
      if (session === voiceSession.current && result.text.trim()) ask(result.text, undefined, true)
    } catch (error) {
      if (session !== voiceSession.current) return
      const reason = error instanceof Error ? error.message : ""
      setPhoneMode(!phone && ["unsupported", "language", "retry", "timeout"].includes(reason) ? "offer" : null)
      if (reason === "cancelled") return
      const hints: Record<string, string> = {
        noProvider: en ? "No speech app is available. Try your keyboard’s mic." : "خدمة إملاء الهاتف غير متاحة. جرّب ميكروفون لوحة المفاتيح.",
        denied: en ? "Allow microphone access in the app’s Android settings." : "فعّل إذن الميكروفون من إعدادات التطبيق في الهاتف.",
        language: en ? "Download English in your phone’s offline speech settings." : "نزّل العربية من إعدادات التعرّف على الكلام بلا إنترنت في هاتفك.",
        unsupported: en ? "On-device speech is unavailable on this phone." : "خدمة التعرّف على الكلام بلا إنترنت غير متاحة حاليًا على هاتفك.",
        busy: en ? "Microphone busy. Try again shortly." : "الميكروفون مشغول، حاول بعد لحظات.",
      }
      setVoiceHint(hints[reason] || (en ? "I didn’t catch that. Try again." : "ما سمعتش الأمر بوضوح، جرّب تاني."))
    } finally {
      if (session === voiceSession.current) setListening(false)
    }
  }

  const morning = new Date().getHours() < 12
  const shortcuts = [
    [
      BookOpen,
      en ? "Adhkar" : "الأذكار",
      en
        ? morning
          ? "Open morning adhkar"
          : "Open evening adhkar"
        : morning
          ? "افتح أذكار الصباح"
          : "افتح أذكار المساء",
    ],
    [RadioTower, en ? "Radio" : "الراديو", en ? "Play radio" : "شغل الراديو"],
    [Headphones, en ? "Al-Kahf" : "الكهف", en ? "Play surah 18" : "شغل سورة الكهف"],
    [Compass, en ? "Qibla" : "القبلة", en ? "Open qibla" : "افتح القبلة"],
  ] as const

  return (
    <>
      {transcript &&
        createPortal(
          <FloatingToast message={transcript} isVisible variant="info" onClose={() => setTranscript("")} />,
          document.body,
        )}
      {/* نافذة الدردشة */}
      {isOpen &&
        createPortal(
          <div
            ref={panel}
            className={ui.chat + " " + ed.edition}
            dir={dir}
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
                      : en
                        ? "On-device commands · No fatwas"
                        : "أوامر محلية · لا يقدّم فتاوى"}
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
                    <div key={index} className={msg.sender === "user" ? "flex justify-end mb-2" : "flex mb-2"}>
                      <div className={ui.bubble} data-user={msg.sender === "user"}>
                        <p dir="auto">{msg.text}</p>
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
                              const topic = msg.topic
                              if (!topic) return
                              setIsOpen(false)
                              afterClosingStep(() => navigate(topic.view, topic.id))
                            }}
                          >
                            فتح {msg.topic.label} <ChevronLeft size={16} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  {choices.length > 0 && (
                    <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label={en ? "Suggestions" : "اقتراحات"}>
                      {choices.map((item,i) => (
                        <Button key={item.label} type="button" variant="outline" disabled={busy || listening}
                          className="h-auto min-h-11 whitespace-normal rounded-2xl border-primary/30 bg-primary/5 px-4 py-2 text-start"
                          onClick={() => ask(String(i+1))}>
                          {choices.length === 1 ? (en ? "Yes" : "أيوه") : `${i+1} · ${item.label}`}
                          <ChevronLeft className="ltr:rotate-180" size={16}/>
                        </Button>
                      ))}
                      <Button variant="ghost" type="button" disabled={busy || listening} onClick={() => ask(en ? "No" : "لا")}>
                        {en ? "No" : "لا"}
                      </Button>
                    </div>
                  )}
                  {messages.length === 1 && !online && !listening && (
                    <div className={ui.examples}>
                      {(en
                        ? ["Show me Islam Sobhi", "Shaarawi lessons", "Open prayer times"]
                        : ["فاضل كام على المغرب؟", "فين وصلت في الختمة؟", "وقف الصوت بعد نص ساعة"]
                      ).map((example) => (
                        <button key={example} type="button" onClick={() => ask(example)}>
                          {example}
                          <ChevronLeft size={15} className="ltr:rotate-180" />
                        </button>
                      ))}
                    </div>
                  )}
                  {busy && <p role="status">{t("جارٍ تحضير الإجابة…")}</p>}
                  <div ref={messagesEndRef} />
                </div>

                {/* أزرار سريعة */}
                <div className="border-t border-border px-2.5 pb-1 pt-2 md:px-3">
                  {listening ? (
                    <div role="status" className={ui.listening}>
                      <span aria-hidden="true">
                        <i />
                        <i />
                        <i />
                        <i />
                        <i />
                      </span>
                      {phoneMode === "active"
                        ? en ? "Waiting for phone dictation…" : "في انتظار إملاء الهاتف…"
                        : en ? "Listening on this device…" : "بسمعك على الجهاز…"}
                    </div>
                  ) : (
                    <>
                      {voiceHint && !online ? (
                        <div role="status" className="rounded-2xl bg-muted px-3 py-2 text-sm text-foreground">
                          <p>{voiceHint}</p>
                          {phoneMode === "offer" && (
                            <>
                              <p className="my-1 text-xs leading-relaxed text-muted-foreground">
                                {en
                                  ? "Your phone’s provider may process your voice online. The command runs locally."
                                  : "قد يرسل الهاتف صوتك لمزوّد الإملاء عبر الإنترنت. يُنفَّذ الأمر داخل طمأنينة."}
                              </p>
                              <Button type="button" className="w-full" disabled={busy} onClick={() => dictate(true)}>
                                {en ? "Use phone dictation once" : "استخدام إملاء الهاتف لمرة واحدة"}
                              </Button>
                            </>
                          )}
                          <button
                            type="button"
                            className="py-2 font-semibold text-primary underline underline-offset-4"
                            onClick={() => {
                              setVoiceHint("")
                              inputRef.current?.focus()
                            }}
                          >
                            {en ? "Type or use your keyboard’s mic" : "اكتب الأمر أو استخدم ميكروفون لوحة المفاتيح"}
                          </button>
                        </div>
                      ) : !online && (
                        <div className={ui.quick}>
                          {shortcuts.map(([Icon, label, command]) => (
                            <Button
                              key={label}
                              variant="outline"
                              disabled={busy}
                              size="sm"
                              onClick={() => ask(command)}
                            >
                              <Icon aria-hidden />
                              <small>{label}</small>
                            </Button>
                          ))}
                        </div>
                      )}
                      {document.documentElement.dataset.pushEnv === "testing" &&
                        (available ? (
                          <label className="flex gap-2 items-center py-2 text-xs">
                            <input
                              type="checkbox"
                              checked={online}
                              disabled={busy}
                              onChange={(e) => setOnline(e.target.checked)}
                            />
                            {t("إرسال سؤالي إلى Dahl للإجابة الآلية")}
                          </label>
                        ) : (
                          <button
                            type="button"
                            disabled={checkService}
                            className="block mx-auto text-xs text-muted-foreground py-2"
                            onClick={() => setCheckService(true)}
                          >
                            {checkService
                              ? en
                                ? "Using local commands"
                                : "الأوامر المحلية مفعّلة"
                              : en
                                ? "Check online Q&A availability"
                                : "تحقّق من توفر الإجابات عبر الإنترنت"}
                          </button>
                        ))}
                    </>
                  )}
                </div>

                {/* إدخال الرسائل */}
                <form
                  onSubmit={(event) => {
                    event.preventDefault()
                    if (!listening) ask(input)
                  }}
                  className="flex items-center gap-2 border-t border-border px-2.5 py-2 md:px-3"
                >
                  <input
                    ref={inputRef}
                    type="text"
                    aria-label={t("اكتب سؤالك")}
                    className="flex h-11 min-w-0 w-full rounded-2xl border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                    disabled={listening}
                    placeholder={available && online ? t("اكتب سؤالك…") : en ? "Type a command…" : "اكتب أمرًا…"}
                    value={input}
                    onChange={(e) => { setVoiceHint(""); setInput(e.target.value) }}
                    maxLength={300}
                  />
                  {voice && !online && (
                    <button
                      type="button"
                      aria-pressed={listening}
                      className={ui.mic}
                      aria-label={
                        listening
                          ? en
                            ? "Cancel listening"
                            : "إلغاء الاستماع"
                          : en
                            ? "Voice command"
                            : "أمر صوتي"
                      }
                      disabled={busy}
                      onClick={() => dictate()}
                    >
                      {listening ? <Square size={18} fill="currentColor" /> : <Mic size={21} />}
                    </button>
                  )}
                  <Button
                    type="submit"
                    variant="default"
                    size="lg"
                    disabled={busy || listening || !input.trim()}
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

      {assistantSlot ? (
        createPortal(
          <button
            ref={toggleBtnRef}
            type="button"
            className={ui.askTmanina}
            onClick={handleToggle}
            aria-expanded={isOpen}
            aria-haspopup="dialog"
          >
            <MessageCircleMore size={20} strokeWidth={1.9} aria-hidden="true" />
            <span>{t("اسأل طمأنينة")}</span>
          </button>,
          assistantSlot,
        )
      ) : (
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
      )}
    </>
  )
}
