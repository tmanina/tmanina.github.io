"use client"

import { usePlayerCommands } from "./assistant-player"

import { useLanguage } from "@/components/language-provider"
import { useListening } from "@/components/use-listening"
import { createPortal } from "react-dom"
import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useRadioContext } from "@/contexts/radio-context"
import { ChevronDown, ChevronLeft, Clock3, Pause, Play, RadioTower, Search, Volume2, X } from "lucide-react"
import { normalizeArabic } from "./quran-reader/mushaf-index"
import { RecitationDock } from "./recitation-dock"
import { EditionHeader } from "./library-edition"
import s from "./library-edition.module.css"
import r from "./recitation.module.css"
import { FloatingToast } from "@/components/floating-toast"
import type { ToastVariant } from "@/components/floating-toast"
import {
  type Radio,
  categories as categoryList,
  manualRadios,
  RADIOS_API_URL,
  categorizeRadio as categorizeRadioFn,
  getCategoryIcon as getCategoryIconFn,
} from "./radio-player-data"

interface RadioPlayerProps {
  visible: boolean
  onTrack: (active: boolean) => void
  onOpen: () => void
  onBack: () => void
}

export function RadioPlayer({ onBack, visible, onTrack, onOpen }: RadioPlayerProps) {
  const { t } = useLanguage()
  // Separate owner from the quick radio, even when both select Cairo.
  const owner = -3
  const anchor = React.useRef<HTMLDivElement>(null)
  const [mini, setMini] = React.useState(false)
  const [timerOpen, setTimerOpen] = React.useState(false)
  const [deadline, setDeadline] = React.useState(0)
  const [remaining, setRemaining] = React.useState(0)
  const router = useRouter()
  const searchParams = useSearchParams()
  const { activeRadioId, activeIsPlaying, setActiveRadio } = useRadioContext()
  const selectedCategory = searchParams.get("category")

  const [radios, setRadios] = React.useState<Radio[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [playingRadio, setPlayingRadio] = React.useState<Radio | null>(null)
  const [isPlaying, setIsPlaying] = React.useState(false)
  const [volume, setVolume] = React.useState(0.7)
  const [searchQuery, setSearchQuery] = React.useState("")
  const [toast, setToast] = React.useState<{ message: string; variant: ToastVariant } | null>(null)
  const handleCloseToast = React.useCallback(() => setToast(null), [])

  const { audioRef, browserRef, native } = useListening({
    metadata: (url) => ({
      title: radios.find((r) => r.url === url)?.name || "إذاعة القرآن الكريم",
      artist: "طمأنينة · بث مباشر",
      live: true,
    }),
    playing: () => {
      setIsPlaying(true)
      if (playingRadio) setActiveRadio(owner, true)
    },
    pause: () => setIsPlaying(false),
    error: () => {
      setIsPlaying(false)
      setToast({ message: "تعذّر تشغيل الإذاعة. جرّب محطة أخرى.", variant: "warning" })
    },
  })
  const categories = categoryList

  React.useEffect(() => {
    fetchRadios()
  }, [])

  React.useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume
    }
  }, [volume])

  // Setup Media Session API for background playback and notifications
  React.useEffect(() => {
    if (native || !playingRadio) return
    if ("mediaSession" in navigator && playingRadio) {
      // Get the category name for the current radio
      const categoryId = categorizeRadioFn(playingRadio)
      const category = categories.find((c) => c.id === categoryId)

      navigator.mediaSession.metadata = new MediaMetadata({
        title: playingRadio.name,
        artist: "إذاعة القرآن الكريم",
        album: category?.name || "مكتبة الإذاعات",
        artwork: [
          { src: "/icon-192x192.png", sizes: "192x192", type: "image/png" },
          { src: "/icon-512x512.png", sizes: "512x512", type: "image/png" },
        ],
      })

      // Set playback state
      navigator.mediaSession.playbackState = isPlaying ? "playing" : "paused"

      // Play Handler
      navigator.mediaSession.setActionHandler("play", () => {
        if (audioRef.current) {
          audioRef.current.play().catch(() => setIsPlaying(false))
          setIsPlaying(true)
        }
      })

      // Pause Handler
      navigator.mediaSession.setActionHandler("pause", () => {
        if (audioRef.current) {
          audioRef.current.pause()
          setIsPlaying(false)
        }
      })

      // Stop Handler
      navigator.mediaSession.setActionHandler("stop", () => {
        stopRadio()
      })
    }

    // Cleanup on unmount or when radio stops
    return () => {
      if ("mediaSession" in navigator) {
        navigator.mediaSession.playbackState = "none"
        navigator.mediaSession.metadata = null
        navigator.mediaSession.setActionHandler("play", null)
        navigator.mediaSession.setActionHandler("pause", null)
        navigator.mediaSession.setActionHandler("stop", null)
      }
    }
  }, [playingRadio, isPlaying])

  // Only recover the current stream, never a paused or expired session.
  React.useEffect(() => {
    const audio = browserRef.current
    if (!audio || !playingRadio || !isPlaying) return
    let attempts = 0
    let retry: number | undefined
    let disposed = false
    const current = () =>
      !disposed && audio.getAttribute("src") === playingRadio.url && (!deadline || Date.now() < deadline)
    function cancel() {
      window.clearTimeout(retry)
      retry = undefined
    }
    function recover() {
      if (!current() || retry !== undefined || attempts >= 5) return
      retry = window.setTimeout(() => {
        retry = undefined
        if (!current()) return
        audio!.load()
        void audio!.play().catch(() => {
          if (current()) setIsPlaying(false)
        })
      }, 2000 * ++attempts)
    }
    function ready() {
      attempts = 0
      cancel()
    }
    function resume() {
      if (current() && audio!.paused) void audio!.play().catch(recover)
    }
    const keepAlive = window.setInterval(resume, 30000)
    document.addEventListener("visibilitychange", resume)
    audio.addEventListener("stalled", recover)
    audio.addEventListener("playing", ready)
    return () => {
      disposed = true
      cancel()
      window.clearInterval(keepAlive)
      document.removeEventListener("visibilitychange", resume)
      audio.removeEventListener("stalled", recover)
      audio.removeEventListener("playing", ready)
    }
  }, [playingRadio, isPlaying, deadline, browserRef])

  React.useEffect(() => onTrack(!!playingRadio), [playingRadio, onTrack])
  React.useEffect(() => {
    if (playingRadio && activeIsPlaying && activeRadioId !== null && activeRadioId !== owner) stopRadio(false)
  }, [activeRadioId, activeIsPlaying])
  function setTimer(minutes: number) {
    const until = minutes ? Date.now() + minutes * 60000 : 0
    native?.setSleepDeadline(until)
    setDeadline(until)
    setRemaining(minutes * 60)
    setTimerOpen(false)
  }
  React.useEffect(() => {
    if (!deadline) return
    function tick() {
      const left = Math.ceil((deadline - Date.now()) / 1000)
      if (left > 0) {
        setRemaining(left)
        return
      }
      stopRadio()
      setToast({ message: "توقّف البث لانتهاء المؤقّت", variant: "info" })
    }
    const id = setInterval(tick, 500)
    document.addEventListener("visibilitychange", tick)
    return () => {
      clearInterval(id)
      document.removeEventListener("visibilitychange", tick)
    }
  }, [deadline])
  const time = remaining ? Math.floor(remaining / 60) + ":" + String(remaining % 60).padStart(2, "0") : ""
  const fetchRadios = async () => {
    try {
      setLoading(true)
      setError(null)

      const response = await fetch(RADIOS_API_URL)
      if (!response.ok) throw new Error("فشل تحميل الإذاعات")
      const data = await response.json()
      if (!Array.isArray(data.radios)) throw Error()
      const combined: Radio[] = [...manualRadios, ...data.radios]
      setRadios(
        combined.filter(
          (x, i) =>
            x &&
            typeof x.name === "string" &&
            /^https:\/\//.test(x.url) &&
            combined.findIndex((y) => y?.url === x.url) === i,
        ),
      )
    } catch (err) {
      setRadios(manualRadios)
      setError("تعذّر تحديث الدليل. نعرض المحطات المدمجة مؤقتًا.")
    } finally {
      setLoading(false)
    }
  }

  const getRadiosByCategory = (categoryId: string): Radio[] => {
    return radios.filter((radio) => categorizeRadioFn(radio) === categoryId)
  }

  const selected = categories.find((c) => c.id === selectedCategory)
  const query = normalizeArabic(searchQuery).toLowerCase()
  const filteredRadios = radios.filter(
    (x) =>
      categorizeRadioFn(x) !== "excluded" &&
      (!selected || categorizeRadioFn(x) === selected.id) &&
      normalizeArabic(x.name).toLowerCase().includes(query),
  )
  const playRadio = (radio: Radio) => {
    setActiveRadio(owner, true)
    if (playingRadio?.url === radio.url) {
      togglePlayPause()
    } else {
      setPlayingRadio(radio)
      setIsPlaying(true)
      if (audioRef.current) {
        audioRef.current.src = radio.url
        audioRef.current.play().catch(() => setIsPlaying(false))
      }
      setMini(false)
      window.scrollTo(0, 0)
    }
  }

  const togglePlayPause = () => {
    if (!audioRef.current) return

    if (isPlaying) {
      audioRef.current.pause()
      setIsPlaying(false)
      if (playingRadio) setActiveRadio(owner, false)
    } else {
      if (playingRadio) setActiveRadio(owner, true)
      audioRef.current.play().catch(() => setIsPlaying(false))
      setIsPlaying(true)
    }
  }

  usePlayerCommands(!!playingRadio && activeRadioId === owner, isPlaying, togglePlayPause, setTimer)

  const stopRadio = (release = true) => {
    setTimer(0)
    setMini(false)
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.removeAttribute("src")
      audioRef.current.load()
    }
    setPlayingRadio(null)
    setIsPlaying(false)
    if (release) setActiveRadio(null, false)
  }

  const handleCategorySelect = (categoryId: string) => {
    router.push(`?view=media&id=radio&category=${categoryId}`)
    setSearchQuery("")
  }

  const handleBackToCategories = () => {
    router.push(`?view=media&id=radio`)
    setSearchQuery("")
  }

  const play = (
    <button
      className={r.play}
      onClick={togglePlayPause}
      aria-label={isPlaying ? t("إيقاف مؤقت") : t("تشغيل الإذاعة")}
    >
      {isPlaying ? <Pause /> : <Play />}
    </button>
  )
  return (
    <>
      {!native && (
        <audio
          ref={browserRef}
          onEnded={() => stopRadio()}
          onPlaying={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onError={() => {
            if (browserRef.current?.getAttribute("src")) {
              setIsPlaying(false)
              setToast({ message: "تعذّر الاتصال بالبث، جرّب محطة أخرى", variant: "warning" })
            }
          }}
        />
      )}
      {toast &&
        createPortal(
          <FloatingToast
            message={toast.message}
            variant={toast.variant}
            isVisible
            onClose={handleCloseToast}
          />,
          document.body,
        )}
      {playingRadio && (
        <div className={r.page} style={{ paddingBottom: 0 }}>
          <div className={r.player} ref={anchor} hidden={!visible || mini}>
            <div className={r.row}>
              <span className={r.symbol} data-active={isPlaying}>
                <RadioTower />
              </span>
              <div className="flex-1 min-w-0">
                <p>{isPlaying ? t("على الهواء") : t("إذاعة مباشرة")}</p>
                <h2>{playingRadio.name}</h2>
              </div>
              <button onClick={() => setMini(true)} aria-label={t("تصغير المشغّل")}>
                <ChevronDown />
              </button>
              <button onClick={() => stopRadio()} aria-label={t("إغلاق الإذاعة")}>
                <X />
              </button>
            </div>
            <div className={r.tools}>
              {play}
              <Volume2 size={18} />
              <input
                type="range"
                className="min-w-0 flex-1"
                aria-label={t("مستوى الصوت")}
                value={volume}
                min="0"
                max="1"
                step=".01"
                onChange={(e) => setVolume(Number(e.target.value))}
              />
              <button
                aria-label={t("مؤقت الإذاعة")}
                aria-expanded={timerOpen}
                onClick={() => setTimerOpen(!timerOpen)}
              >
                <Clock3 size={18} />
                <bdi>{time || "المؤقّت"}</bdi>
              </button>
            </div>
            {timerOpen && (
              <form
                className={r.timer}
                onSubmit={(e) => {
                  e.preventDefault()
                  setTimer(Number(new FormData(e.currentTarget).get("minutes")))
                }}
              >
                <p>{t("إيقاف البث بعد")}</p>
                <div>
                  {[5, 15, 30, 60].map((n) => (
                    <button type="button" key={n} onClick={() => setTimer(n)}>
                      {n} {t("دقيقة")}
                    </button>
                  ))}
                </div>
                <div>
                  <input
                    name="minutes"
                    type="number"
                    required
                    min={1}
                    max={1440}
                    aria-label={t("مدة المؤقت بالدقائق")}
                    placeholder={t("دقائق")}
                  />
                  <button>{t("تأكيد")}</button>
                  {deadline > 0 && (
                    <button type="button" onClick={() => setTimer(0)}>
                      {t("إلغاء المؤقّت")}
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
          <RecitationDock
            radio
            anchor={anchor}
            mini={mini || !visible}
            minimize={(v) => {
              setMini(v)
              if (!visible && !v) onOpen()
            }}
            close={() => stopRadio()}
            title={playingRadio.name}
            artist="إذاعة مباشرة"
            time={time}
            play={play}
            controls={play}
          />
        </div>
      )}
      {visible && (
        <section className={s.edition + " pb-24"}>
          <button onClick={selected ? handleBackToCategories : onBack} className={s.tag + " mb-3 min-h-10"}>
            {selected ? t("كل الإذاعات") : t("رجوع للمكتبة")}
            <ChevronLeft size={16} />
          </button>
          <EditionHeader
            title={selected?.name || "مكتبة الإذاعات"}
            count={loading ? "جارٍ تحديث الدليل…" : filteredRadios.length + " محطة"}
            subtitle={selected?.description || "اختر قسمًا أو ابحث عن قارئ أو إذاعة للاستماع المباشر."}
          />
          <label className={s.search + " mb-4"}>
            <Search size={18} />
            <input
              type="search"
              placeholder={selected ? t("ابحث في القسم…") : t("ابحث في كل الإذاعات…")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </label>
          {error && (
            <div className={s.row + " mb-3"}>
              {error}
              <button className={s.tag} onClick={fetchRadios}>
                {t("إعادة المحاولة")}
              </button>
            </div>
          )}
          <div className={s.grid}>
            {!selected && !query
              ? categories.map((c) => {
                  const count = getRadiosByCategory(c.id).length
                  return count ? (
                    <button
                      key={c.id}
                      className={s.card + " text-start"}
                      onClick={() => handleCategorySelect(c.id)}
                    >
                      <span className={s.row}>
                        <span className={s.icon}>
                          <i className={"fas " + c.icon} />
                        </span>
                        <span className={s.title}>{c.name}</span>
                        <ChevronLeft className="ms-auto shrink-0" size={17} />
                      </span>
                      <span className={s.tools}>
                        <span className="text-sm text-muted-foreground">{c.description}</span>
                        <span className={s.tag}>{count} {t("محطة")}</span>
                      </span>
                    </button>
                  ) : null
                })
              : filteredRadios.map((station) => {
                  const current = station.url === playingRadio?.url
                  return (
                    <button
                      key={station.url}
                      data-current={current}
                      className={s.card}
                      onClick={() => playRadio(station)}
                    >
                      <span className={s.row}>
                        <span className={s.icon}>
                          <i className={"fas " + getCategoryIconFn(station)} />
                        </span>
                        <span className={s.title}>{station.name}</span>
                        <span className={s.play + " ms-auto"}>
                          {current && isPlaying ? <Pause size={18} /> : <Play size={18} />}
                        </span>
                      </span>
                    </button>
                  )
                })}
          </div>
          {!loading && !filteredRadios.length && <p className="text-center my-6">{t("لا توجد محطة مطابقة")}</p>}
        </section>
      )}
    </>
  )
}
